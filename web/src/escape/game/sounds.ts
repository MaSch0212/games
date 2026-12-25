// What an Escape move sounds like. Everything a move can do (core/play.js apply: the fields of `Happened`) and every extra
// has an entry here: the sound it makes, or why it makes none. sounds.test.ts fails for one without, so a new extra cannot
// come in silent by accident (docs/audio.md).
import type { Sfx } from '../../shared/audio';
import { exitColor, exitOpen, iceLeft, lockedNow } from '../core/play.js';
import type { Board, Happened, State } from '../core/types';

export type Sound = { id: Sfx; rate?: number; gain?: number; delay?: number };
type Rule = Sound | { silent: string };

export const EVENT_SOUNDS: Record<keyof Happened, Rule> = {
  exit: { id: 'shoot', rate: 0.75, gain: 0.7 },
  left: { id: 'target' }, // higher with every block that has left
  peeled: { id: 'swap', rate: 0.9 },
  painted: { id: 'swap', rate: 1.15 },
};
export const FEATURE_SOUNDS: Record<string, Rule> = {
  stone: { silent: 'a stone slides and is put down like any block' },
  arrow: { silent: 'slides like any block; against its arrow it does not move (bump, as every refusal)' },
  ice: { id: 'swap', rate: 1.4, gain: 0.7, delay: 0.16 }, // the last of it melts
  layer: { silent: 'heard as `peeled`' },
  crate: { id: 'land', rate: 0.8, delay: 0.14 }, // it falls apart
  lock: { id: 'click', delay: 0.16 }, // the locks spring open
  shutter: { id: 'click', rate: 0.65, gain: 0.35, delay: 0.06 }, // with every move: soft
  frost: { id: 'swap', rate: 1.25, gain: 0.7, delay: 0.2 }, // the exit thaws, as ice does
  mat: { silent: 'a carpet: it only keeps other colours off' },
  latch: { id: 'click', rate: 0.9, delay: 0.2 }, // its lock springs open
  change: { id: 'swap', rate: 0.75, gain: 0.45, delay: 0.12 }, // an exit takes its other colour
  paint: { silent: 'heard as `painted`' },
  count: { id: 'click', rate: 0.8, gain: 0.7, delay: 0.14 }, // the exit has taken its last block
  fuse: { id: 'blast', gain: 0.8 }, // it ran out
};
/** Putting a block down, sliding it a cell, taking hold of it, one that cannot move. */
export const DROP: Sound = { id: 'push' }, SLIDE: Sound = { id: 'step', rate: 1.15 }, TAKE: Sound = { id: 'step', rate: 1.35 }, REFUSED: Sound = { id: 'bump' };

export function moveSounds(B: Board, before: State, after: State, ev: Happened, lost: boolean): Sound[] {
  const out: Sound[] = [], add = (r: Rule, more: Partial<Sound> = {}) => { if ('id' in r) out.push({ ...r, ...more }); };
  if (ev.exit === undefined) out.push(DROP); else add(EVENT_SOUNDS.exit);
  if (ev.left) add(EVENT_SOUNDS.left, { delay: 0.12, rate: Math.min(1.5, 0.9 + 0.05 * after.out) });
  if (ev.peeled) add(EVENT_SOUNDS.peeled);
  if (ev.painted) add(EVENT_SOUNDS.painted);
  const blocks = [...B.blocks.keys()].filter((b) => after.pos[b]! >= 0), exits = [...B.exits.keys()];
  if (blocks.some((b) => iceLeft(B, before, b) && !iceLeft(B, after, b))) add(FEATURE_SOUNDS.ice!);
  if (blocks.some((b) => lockedNow(B, before, b) && !lockedNow(B, after, b))) add(FEATURE_SOUNDS.lock!);
  if (B.blocks.some((b, i) => b.crate && before.pos[i]! >= 0 && after.pos[i]! < 0)) add(FEATURE_SOUNDS.crate!);
  const opened = exits.filter((e) => !exitOpen(B, before, e) && exitOpen(B, after, e));
  if (opened.some((e) => B.exits[e]!.ice)) add(FEATURE_SOUNDS.frost!);
  if (opened.some((e) => B.exits[e]!.lock)) add(FEATURE_SOUNDS.latch!);
  if (exits.some((e) => B.exits[e]!.count && exitOpen(B, before, e) && !exitOpen(B, after, e))) add(FEATURE_SOUNDS.count!);
  else if (B.shutters) add(FEATURE_SOUNDS.shutter!);
  if (exits.some((e) => exitColor(B, before, e) !== exitColor(B, after, e))) add(FEATURE_SOUNDS.change!);
  if (lost) add(FEATURE_SOUNDS.fuse!);
  return out;
}
