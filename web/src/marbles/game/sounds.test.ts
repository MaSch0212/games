import { describe, expect, it } from 'vitest';
import { compile } from '../core/board.js';
import { FEATURES } from '../core/features.js';
import { apply, happened, start } from '../core/play.js';
import type { Layout } from '../core/types';
import { EVENT_SOUNDS, FEATURE_SOUNDS, HEARD_SOUNDS, tapSounds } from './sounds';

/** What is heard when the boxes are opened one after the other. */
function heard(level: Partial<Layout>, taps: number[]) {
  const B = compile({ parts: [], covers: [], rows: [], lanes: [], room: 14, ...level });
  if (B.errors) throw new Error(B.errors.join());
  let S = start(B);
  return taps.map((b) => { const ev = happened(), before = S; S = apply(B, S, b, ev); return tapSounds(B, before, S, ev).map((s) => s.id); });
}
const plain = ['box-open', 'marble-pour'];

describe('marbles sounds', () => {
  it('has a sound, or a reason for none, for everything that happens and every extra', () => {
    expect(Object.keys(happened()).filter((k) => !(k in EVENT_SOUNDS))).toEqual([]);
    expect(['in', 'full', 'over', 'rest'].filter((k) => !(k in HEARD_SOUNDS))).toEqual([]);
    expect(FEATURES.filter((f: string) => !(f in FEATURE_SOUNDS)), 'add these to FEATURE_SOUNDS in sounds.ts (see docs/audio.md)').toEqual([]);
  });
  it('a box; a plate that lifts off; a crate that is hit and falls apart; a chain', () => {
    expect(heard({ rows: ['12'], lanes: ['111', '222'] }, [0])).toEqual([plain]);
    expect(heard({ rows: ['12'], covers: ['p1011:3'], lanes: ['111', '222'] }, [0])).toEqual([[...plain, 'gate']]);
    expect(heard({ rows: ['123'], covers: ['c1011:2'], lanes: ['111', '222', '333'] }, [0, 2])).toEqual([[...plain, 'smash'], [...plain, 'smash']]);
    expect(heard({ rows: ['A2'], parts: ['A1k1'], covers: ['l1011:1'], lanes: ['111', '222'] }, [0])).toEqual([[...plain, 'click']]);
  });
  it('a dispenser, two tied boxes, a mystery box, a belt that gets full', () => {
    expect(heard({ rows: ['F', '1'], parts: ['FFv2'], lanes: ['111', '222'] }, [0])).toEqual([[...plain, 'push']]);
    expect(heard({ rows: ['AB'], parts: ['A1=B', 'B2=A'], lanes: ['111', '222'] }, [0])).toEqual([[...plain, 'box-open']]);
    expect(heard({ rows: ['A', '1'], parts: ['A2?'], lanes: ['111', '222'] }, [1])).toEqual([[...plain, 'peel']]);
    expect(heard({ rows: ['12'], lanes: ['222111'], room: 4 }, [0])).toEqual([[...plain, 'belt-warn']]);
  });
});
