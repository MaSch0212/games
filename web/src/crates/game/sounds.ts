// What a Crates move sounds like. Every flag a move's event can carry (core/engine.js: step() and settle()) and every
// tile kind has an entry here: the sound it makes, or why it makes none. sounds.test.ts fails for a flag or a tile
// without one, so a new mechanic cannot come in silent by accident (docs/audio.md).
import { doorOpen, K, pressedPlates } from '../core/engine.js';
import type { Sfx } from '../../shared/audio';

/** at: when it is heard. move: as the move starts; box: when the pushed box gets where it goes; end: when the player does. */
export type Rule = { sfx: Sfx; at: 'move' | 'box' | 'end'; rate?: number; gain?: number } | { silent: string };

export const EVENT_SOUNDS: Record<string, Rule> = {
  push: { sfx: 'push', at: 'move' },
  pull: { silent: 'a pull is a push too (ev.push): it sounds like one' },
  box: { silent: 'the pushed box itself: its landing is heard below (fall into a hole, ding on its target)' },
  path: { silent: 'data: the cells the player crossed' },
  walkEnd: { silent: 'data: where the walk ended' },
  to: { silent: 'data: where the player ends' },
  carried: { silent: 'data: what the belts carried on; each entry is heard like a move of its own' },
  key: { sfx: 'pickup', at: 'end' },
  magnet: { sfx: 'pickup', at: 'end', rate: 0.749 },
  lock: { sfx: 'click', at: 'end' },
  latch: { sfx: 'click', at: 'end', rate: 0.9 },
  teleport: { sfx: 'teleport', at: 'end' },
  btele: { sfx: 'teleport', at: 'box', rate: 1.335 },
  paint: { sfx: 'swap', at: 'box', rate: 1.15 },
  sticky: { sfx: 'click', at: 'box', rate: 0.7, gain: 0.8 },
  fill: { silent: 'the box falls into the hole: heard as fall (box.consumed)' },
  slide: { sfx: 'bounce', at: 'move', rate: 1.3, gain: 0.5 },
  deflect: { sfx: 'bounce', at: 'move', rate: 0.85, gain: 0.6 },
  belt: { sfx: 'click', at: 'end', rate: 0.6, gain: 0.5 },
  arrow: { silent: 'a one-way gate is floor in its direction; going against it is refused (bump)' },
  fence: { silent: 'the player walks over it like floor; a box is refused (bump)' },
  laser: { silent: 'the player never touches a beam; a move into one is refused (zap)' },
  door: { silent: 'walking through an open door is like floor; doors are heard as they open and shut (doorSounds)' },
  invdoor: { silent: 'as door' },
  alldoor: { silent: 'as door' },
};

/** How each tile is heard, for the record (and the test): a tile is covered by an event above or by a state change. */
export const TILE_SOUNDS: Record<keyof typeof K, string> = {
  FLOOR: 'step', WALL: 'bump (refused move)', HOLE: 'fall (a box drops in)', ICE: 'slide', ARROW: 'arrow',
  DOOR: 'open / close as it opens or shuts', PLATE: 'the doors it opens or shuts', TELE: 'teleport', FENCE: 'fence',
  KEY: 'key', LOCK: 'lock', BELT: 'belt', DEFLECT: 'deflect', BTELE: 'btele', CRUMB: 'fall, softly, as it crumbles',
  LATCH: 'latch', MAGNET: 'magnet',
};

export type Play = { id: Sfx; delay: number; rate?: number; gain?: number };
type Ev = Record<string, any>;
type State = { p: number; bp: number[]; it: number[] };

/**
 * The sounds of one move from `before` to `after` with its event, in time with the renderer (cell: seconds per cell,
 * 0 without animations).
 */
export function moveSounds(L: any, before: State, after: State, ev: Ev, cell: number): Play[] {
  const out: Play[] = [{ id: ev.push ? 'push' : 'step', delay: 0 }];
  const arrive = Math.max(0, (ev.path?.length ?? 2) - 1) * cell;
  const boxAt = ev.box ? Math.max(0, ev.box.path.length - 1) * cell : arrive;
  const flags = (e: Ev, at: { move: number; box: number; end: number }) => {
    for (const k of Object.keys(e)) {
      const r = EVENT_SOUNDS[k];
      if (e[k] !== true || !r || 'silent' in r || r.sfx === 'push') continue;
      out.push({ id: r.sfx, delay: at[r.at], rate: r.rate, gain: r.gain });
    }
  };
  const landing = (b: Ev, at: number) => {
    if (b.consumed) out.push({ id: 'fall', delay: at });
    else if (L.target[b.to] && L.target[b.to] - 1 === b.color) out.push({ id: 'target', delay: at });
  };
  if (ev.box) landing(ev.box, boxAt);
  flags(ev, { move: 0, box: boxAt, end: arrive });
  // what the belts carried on after the move, one after the other
  let t = Math.max(arrive, boxAt);
  for (const e of ev.carried ?? []) {
    t += Math.max(0, (e.path?.length ?? 2) - 1) * cell;
    if (!e.player) landing(e, t);
    flags(e, { move: t, box: t, end: t });
  }
  // crumbling floor gives way behind the player
  if (after.it.some((c) => L.kind[c] === K.CRUMB && !before.it.includes(c))) out.push({ id: 'fall', delay: cell, rate: 1.4, gain: 0.5 });
  // doors that opened or shut with this move
  const doors = doorCells(L);
  if (doors.length) {
    const p0 = pressedPlates(L, before), p1 = pressedPlates(L, after);
    let opened = false, shut = false;
    for (const c of doors) {
      const a = doorOpen(L, p0, c), b = doorOpen(L, p1, c);
      if (!a && b) opened = true;
      if (a && !b) shut = true;
    }
    const at = Math.max(arrive, boxAt);
    if (opened) out.push({ id: 'open', delay: at, gain: 0.7 });
    if (shut) out.push({ id: 'close', delay: at, gain: 0.7 });
  }
  return out;
}

const doorCache = new WeakMap<object, number[]>();
function doorCells(L: any): number[] {
  let d = doorCache.get(L);
  if (!d) {
    d = [];
    for (let i = 0; i < L.kind.length; i++) if (L.kind[i] === K.DOOR) d.push(i);
    doorCache.set(L, d);
  }
  return d;
}
