// Marbles Endless: the generated levels (kept on this device), the difficulty range and the Options of "New level", and
// generation in web workers. Results live in the normal save, keyed by level id. As Hive's.
import { createSignal } from 'solid-js';
import { featuresFrom, optionsOf, sizeIn, type EndlessOptions } from '../../shared/hub/options';
import { joinLevels, openShelf } from '../../shared/tabs';
import { rangeOf, tierIn, type TierRange } from '../../shared/tier-range';
import { uuid } from '../../shared/uuid';
import { LABELS } from '../core/classify.js';
import { CUSTOM, BOARD_SIZES, makeEndless } from '../core/endless.js';
import type { Made } from '../core/types';
import type { MarblesLevel } from '../levels';
import { race, type Spawn } from './race';

const KEY = 'games.marbles.endless.v1';
const MAX_LEVELS = 1000; // the oldest levels are dropped beyond this

/** What a level is made by: a tier drawn from `range`, extras by chance (from `allow` when some are off) or from `pick` alone, and `sizes`, two stops of SIZES. */
export type EndlessSettings = { range: TierRange; allow?: string[]; pick?: string[]; sizes?: [number, number] };

/** The sizes the Options offer, smallest first. */
export const SIZES = Object.keys(BOARD_SIZES);
/** The sizes (stops of SIZES) nearest to the boards each tier gets by itself (core/generator.js PLAN). */
const SIZES_BY_TIER = [[0], [0, 1], [1], [1, 2], [2]];
/** The Options until the player changes them: every extra on, any size. */
const START: EndlessOptions = { mode: 'mix', off: [], pick: [], size: [0, SIZES.length - 1] };
const optionsFrom = (x: unknown) => optionsOf(x, CUSTOM, START, SIZES.length);

/** A tier's own boards ('auto') while the range holds all their sizes; else a size within the range, the tier's or the nearest. */
export function fieldSizeFor(tier: number, range: [number, number] = [0, SIZES.length - 1]): string {
  const usual = SIZES_BY_TIER[tier - 1], one = range[0] === range[1];
  return !one && usual.every((s) => s >= range[0] && s <= range[1]) ? 'auto' : SIZES[sizeIn(range, usual)];
}

const spawnWorker: Spawn = () => new Worker(new URL('../workers/endless-worker.js', import.meta.url), { type: 'module' });
// a few workers with seeds of their own find a level of the tier sooner; one core is left to the page
const WORKERS = typeof navigator === 'undefined' ? 1 : Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));

/** One level made with `settings`: the first worker's level that is as asked, else the nearest of the others. */
export function generateRaw(settings: EndlessSettings, { spawn = spawnWorker, workers = WORKERS, timeMs, calm = false }: { spawn?: Spawn; workers?: number; timeMs?: number; calm?: boolean } = {}) {
  const tier = tierIn(settings.range);
  const how = { tier, allow: settings.allow ?? null, pick: settings.pick ?? null, size: fieldSizeFor(tier, settings.sizes), ...(timeMs ? { timeMs } : {}), calm };
  // no workers (tests, old browsers): on this thread
  const job = race(how, tier, { spawn, workers, here: (seed) => makeEndless({ ...how, seed, timeMs: timeMs ?? 4000 }) });
  return { ...job, tier };
}

type Job = ReturnType<typeof generateRaw>;
type Spare = { key: string; job: Job; ready: boolean };
/** The first of two jobs with a level that is as asked, else what one of them found; the other is stopped. */
function either(a: Job, b: Job): Job { // (of one tier, or the easier one would win)
  const promise = new Promise<Made | null>((resolve) => {
    let other: Made | null | undefined;
    for (const [job, rest] of [[a, b], [b, a]] as const) void job.promise.then((g) => {
      if (g?.exact) { resolve(g); rest.cancel(); } else if (other === undefined) other = g; else resolve(other ?? g);
    });
  });
  return { promise, tier: a.tier, cancel: () => { a.cancel(); b.cancel(); } };
}

export function createEndless(storage?: Storage, spawn: Spawn = spawnWorker, workers = WORKERS) {
  type Store = { n: number; range: TierRange; options: EndlessOptions; levels: MarblesLevel[] };
  const parse = (s: any): Store => (s && typeof s === 'object'
    ? { n: s.n | 0, range: rangeOf(s.range), options: optionsFrom(s.options), levels: Array.isArray(s.levels) ? s.levels : [] }
    : { n: 0, range: rangeOf(null), options: optionsFrom(null), levels: [] });
  const store = parse(null);
  const [version, setVersion] = createSignal(0); // bumped on every change, so views follow
  /** The next level, made in the background (see generate). */
  let spare: Spare | null = null;
  // another tab's levels are added to those here; the range and the Options are the ones set last
  const shelf = openShelf(KEY, (stored) => {
    const s = parse(stored), { levels, more } = joinLevels(store.levels, s.levels, MAX_LEVELS);
    Object.assign(store, { n: Math.max(store.n, s.n), range: s.range, options: s.options, levels });
    setVersion((v) => v + 1);
    return more;
  }, storage);
  Object.assign(store, parse(shelf.read()));
  const persist = () => { shelf.write(store); setVersion((v) => v + 1); };
  function add({ exact, ...level }: Made): MarblesLevel {
    shelf.catchUp();
    const def: MarblesLevel = { ...level, label: LABELS[level.tier - 1], id: uuid(), n: ++store.n };
    store.levels.push(def);
    if (store.levels.length > MAX_LEVELS) store.levels.splice(0, store.levels.length - MAX_LEVELS);
    persist();
    return def;
  }
  /** "New level": a tier from the range, extras and size as the Options say. */
  const random = (): EndlessSettings => ({ range: [...store.range] as TierRange, ...featuresFrom(store.options, CUSTOM), sizes: store.options.size });
  return {
    random,
    /** What "New level" after a level makes: as the Options say at that moment, whatever the level was made with. */
    nextFor: random,
    range: (): TierRange => { version(); return [...store.range] as TierRange; },
    setRange(r: TierRange) { shelf.catchUp(); store.range = rangeOf(r); persist(); },
    /** The Options as they start (Reset), as a copy. */
    get start() { return optionsFrom(null); },
    options: (): EndlessOptions => { version(); return optionsFrom(store.options); },
    setOptions(o: EndlessOptions) { shelf.catchUp(); store.options = optionsFrom(o); persist(); },
    count: () => { version(); return store.levels.length; },
    /** Newest first. */
    list: (): MarblesLevel[] => { version(); return store.levels.slice().reverse(); },
    find: (id: string) => { version(); return store.levels.find((l) => l.id === id) ?? null; },
    /**
     * A new level made with `settings`. The next one, as "New level" would make it now, is made in the background while
     * this one is played; when the range or the Options ask for something else by then, it is thrown away.
     */
    generate(settings: EndlessSettings, opts: { timeMs?: number } = {}) {
      const key = JSON.stringify(settings);
      let job: Job;
      // (one that is not ready yet was left to one worker: now that somebody waits, the others join in)
      if (spare && spare.key === key) job = spare.ready ? spare.job : either(spare.job, generateRaw({ ...settings, range: [spare.job.tier, spare.job.tier] as TierRange }, { ...opts, spawn, workers: Math.max(1, workers - 1) }));
      else { spare?.job.cancel(); job = generateRaw(settings, { ...opts, spawn, workers }); }
      spare = null;
      let cancelled = false;
      const promise = job.promise.then((g) => {
        if (!g || cancelled) return null;
        const level = add(g);
        if (!spare) {
          const next = random();
          const mine: Spare = spare = { key: JSON.stringify(next), job: generateRaw(next, { ...opts, spawn, workers: 1, calm: true }), ready: false };
          void mine.job.promise.then(() => { mine.ready = true; });
        }
        return level;
      });
      return { promise, cancel: () => { cancelled = true; job.cancel(); } };
    },
  };
}

export type Endless = ReturnType<typeof createEndless>;
export const endless = createEndless();
