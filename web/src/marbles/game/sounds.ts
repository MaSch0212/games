// What Marbles sounds like. Everything a tap can do (core/play.js apply: the fields of `Happened`), everything the marbles do
// on their way (run.ts `Heard`) and every extra has an entry here: the sound it makes, or why it makes none. sounds.test.ts
// fails for one without, so a new extra cannot come in silent by accident (docs/audio.md).
import { climb, type Sfx } from '../../shared/audio';
import { load, openable } from '../core/play.js';
import type { Board, Happened, State } from '../core/types';
import type { Heard } from './run';

export type Sound = { id: Sfx; rate?: number; gain?: number; delay?: number };
type Rule = Sound | { silent: string };

export const EVENT_SOUNDS: Record<keyof Happened, Rule> = {
  opened: { id: 'box-open' },
  filled: { silent: 'heard when the tray is seen to be full (HEARD_SOUNDS.full)' },
  unlocked: { id: 'click', delay: 0.34 }, // a silver key opens a tray's lock
  raised: { id: 'gate', rate: 0.75, gain: 0.8, delay: 0.08 }, // the boxes below come up
  given: { silent: 'heard as `feeder`, `gear` or `chest`' },
  burst: { id: 'crumble', rate: 0.85 }, // a geode bursts
  turned: { silent: 'heard as `gate`' },
  changed: { silent: 'heard as `chameleon`' },
  rolled: { id: 'peel', rate: 0.75, gain: 0.7, delay: 0.08 }, // the cloth runs onto its drum
  walked: { silent: 'heard as `cat`' },
  unwound: { silent: 'heard as `wool`' },
  iced: { silent: 'heard when it is seen to crack (HEARD_SOUNDS.crack)' },
  collected: { silent: 'heard when they go (HEARD_SOUNDS.moons)' },
};
export const POUR: Sound = { id: 'marble-pour', delay: 0.06 };
export const HEARD_SOUNDS: Record<Heard['kind'], Rule> = {
  in: { id: 'marble-tick' }, // a marble drops into its tray
  full: { id: 'tray-full' }, // a note higher with every tray in a row
  crack: { id: 'crumble', rate: 1.6, gain: 0.55 }, // the ice of a tray
  moons: { id: 'tray-full', rate: 1.5, gain: 0.9 }, // all are there, and the drain opens
  over: { id: 'belt-over' },
  rest: { silent: 'the belt just stops' },
};
export const FEATURE_SOUNDS: Record<string, Rule> = {
  hidden: { id: 'peel', rate: 1.3, gain: 0.5, delay: 0.1 }, // its colour shows
  feeder: { id: 'push', rate: 1.1, gain: 0.8, delay: 0.1 },
  veiled: { silent: 'its colour shows as the tray before it goes, which is heard' },
  tied: { id: 'box-open', rate: 1.12, gain: 0.7, delay: 0.1 }, // the other one of the two
  arrow: { silent: 'opens like any box' },
  plate: { id: 'gate', rate: 1.2, gain: 0.7, delay: 0.1 }, // it lifts off
  tube: { id: 'marble-pour', rate: 0.88, delay: 0.22 }, // twice the marbles: a second pour
  chain: { id: 'click', rate: 0.8, delay: 0.32 },
  coupled: { silent: 'two trays that fill are heard as any tray' },
  chest: { id: 'box-open', rate: 0.8, delay: 0.1 },
  crate: { id: 'smash', delay: 0.08 }, // it falls apart; a hit before: CRACK
  lock: { silent: 'heard as `unlocked`' },
  bolt: { id: 'gate', rate: 1.4, gain: 0.6, delay: 0.12 },
  stack: { silent: 'heard as `raised`' },
  gear: { id: 'click', rate: 0.6, gain: 0.7, delay: 0.08 },
  glass: { id: 'crumble', rate: 1.5, gain: 0.6, delay: 0.08 },
  geode: { silent: 'heard as `burst`' },
  gate: { id: 'gate', rate: 1.5, gain: 0.45, delay: 0.1 }, // it turns with every tap: quiet
  chameleon: { id: 'swap', gain: 0.5, delay: 0.12 },
  big: { id: 'marble-pour', rate: 0.88, delay: 0.16 }, // twice the marbles: a second pour
  parcel: { id: 'peel', rate: 0.9, delay: 0.1 }, // its paper tears off; one box less to go: CRACK
  mixed: { silent: 'opens like any box' },
  moon: { silent: 'heard as `moons`' },
  roller: { id: 'click', rate: 0.9, gain: 0.8, delay: 0.22 }, // its drum clicks shut and is gone
  wool: { id: 'peel', rate: 1.1, delay: 0.36 }, // it comes off as the ball gets there
  icy: { silent: 'heard as `crack`' },
  duo: { silent: 'fills like any tray' },
  cat: { id: 'step', rate: 1.3, gain: 0.5, delay: 0.14 }, // on soft paws, with every tap: quiet
};
/** A board of a crate breaks, glass gets a crack. */
const CRACK: Record<string, Sound> = { c: { id: 'smash', rate: 1.3, gain: 0.5, delay: 0.08 }, g: { id: 'settle', rate: 0.75, delay: 0.08 }, k: { id: 'peel', rate: 1.5, gain: 0.5, delay: 0.1 } };
const GONE: Record<string, string> = { p: 'plate', c: 'crate', g: 'glass', l: 'chain', b: 'bolt', k: 'parcel', r: 'roller' };
/** Something that cannot be opened, another box chosen with the keys, a belt with hardly any room left. */
export const REFUSED: Sound = { id: 'bump' }, CHOSE: Sound = { id: 'marble-tick', rate: 0.8 }, WARN: Sound = { id: 'belt-warn', delay: 0.3 };

/** The belt was fuller than three (or two) stars allow: a star goes out. */
export const STAR_LOST: Sound = { id: 'settle', rate: 0.6, delay: 0.3 };

/** The cat, tapped and stroked: no move, so they stand beside FEATURE_SOUNDS. */
export const HISS: Sound = { id: 'hiss' }, PURR: Sound = { id: 'purr' };
/** How often it purrs anew while it is stroked, ms: once a purr is over. */
export const PURR_MS = 1050;

/** How little room is left when the belt warns: less than another box brings that no tray takes. */
export const nearlyFull = (B: Board, S: State) => B.room - load(B, S) <= 1;

export function tapSounds(B: Board, before: State, after: State, ev: Happened): Sound[] {
  const out: Sound[] = [], add = (r: Rule) => { if ('id' in r) out.push({ ...r }); };
  add(EVENT_SOUNDS.opened);
  out.push(POUR);
  const own = ev.opened.filter((o) => !ev.burst.includes(o.box));
  if (own.length > 1) add(FEATURE_SOUNDS.tied!);
  const big = (o: { box: number }) => B.boxes[o.box]!.half >= 0;
  if (own.some(big)) add(FEATURE_SOUNDS.big!);
  if (own.some((o) => o.sets > 3 && !big(o))) add(FEATURE_SOUNDS.tube!);
  if (ev.turned.length) add(FEATURE_SOUNDS.gate!);
  if (ev.changed.length) add(FEATURE_SOUNDS.chameleon!);
  if (ev.walked.length) add(FEATURE_SOUNDS.cat!);
  if (ev.burst.length) { add(EVENT_SOUNDS.burst); out.push({ ...POUR, delay: 0.2 }); }
  if (ev.rolled.length) add(EVENT_SOUNDS.rolled);
  if (ev.unwound.length) add(FEATURE_SOUNDS.wool!);
  if (ev.unlocked.length) add(EVENT_SOUNDS.unlocked);
  if (ev.raised.length) add(EVENT_SOUNDS.raised);
  for (const kind of ['feeder', 'gear', 'chest'] as const) if (ev.given.some((g) => B.givers.some((x) => x.cell === g.from && x.kind === kind))) add(FEATURE_SOUNDS[kind]!);
  const said = new Set<string>();
  B.covers.forEach((k, i) => {
    const was = before.a[B.cov + i]!, now = after.a[B.cov + i]!;
    if (k.kind === 's' || k.kind === 'd' || k.kind === 'n' || was === now || said.has(k.kind)) return;
    if (!now) { said.add(k.kind); add(FEATURE_SOUNDS[GONE[k.kind]!]!); } else if (CRACK[k.kind]) { said.add(k.kind); out.push(CRACK[k.kind]!); }
  });
  const free = (S: State) => new Set(openable(B, S).filter((o) => B.boxes[o.box]!.hidden).map((o) => o.box)), was = free(before);
  if ([...free(after)].some((b) => !was.has(b))) add(FEATURE_SOUNDS.hidden!);
  if (nearlyFull(B, after) && !nearlyFull(B, before) && load(B, after) <= B.room) out.push(WARN);
  return out;
}

/** What the marbles do; `row`: trays filled one after the other without a rest. */
export function heardSound(h: Heard, row: number): Sound | null {
  const r = HEARD_SOUNDS[h.kind];
  if (!('id' in r)) return null;
  return h.kind === 'full' ? { ...r, rate: climb(Math.min(row, 9), 10) } : r;
}
