// Hive Endless: the generated levels (kept on this device), the difficulty range and the Options of
// "New level", and generation in web workers. Results live in the normal save, keyed by level id.
import { createSignal } from 'solid-js';
import { rangeOf, tierIn, type TierRange } from '../../shared/tier-range';
import { featuresFrom, optionsOf, sizeIn, type EndlessOptions } from '../../shared/hub/options';
import { joinLevels, openShelf } from '../../shared/tabs';
import { uuid } from '../../shared/uuid';
import { labelOf } from '../core/legacy.js';
import { BOARD_SIZES, CUSTOM, makeEndless, targetTier, TILINGS } from '../core/endless.js';
import type { HiveLevel } from '../levels';

const KEY = 'games.hive.endless.v1';
const MAX_LEVELS = 1000;

export type Difficulty = 'mixed' | 'easy' | 'medium' | 'hard' | 'expert' | 'master' | 'extreme';
export type BoardSize = 'auto' | 'small' | 'medium' | 'large' | 'huge';
/**
 * "New level": a tier from `range` and what the Options say: clues by chance, from `allow` when some are off, or some of
 * `pick` alone (core/endless.js makeEndless), and `sizes`, two stops of SIZES (left out: any). `Custom`, a choice made by hand:
 * `difficulty`, `feats` and the comb's `size`. Both: the tilings on.
 */
export type Custom = { difficulty: Difficulty; feats: string[]; size?: BoardSize };
export type EndlessSettings = ({ range: TierRange; allow?: string[]; pick?: string[]; sizes?: [number, number] } | Custom) & { tilings?: string[] };
type WorkerLike = { postMessage(m: unknown): void; terminate(): void; onmessage: ((e: MessageEvent) => void) | null; onerror: ((e: ErrorEvent) => void) | null };
type Generated = Omit<HiveLevel, 'id' | 'n' | 'label'> & { exact: boolean };

/** The sizes the Options offer, smallest first. */
export const SIZES = Object.keys(BOARD_SIZES) as BoardSize[];
/** The sizes (stops of SIZES) nearest to the boards each tier gets by itself (core/campaign.js SIZES), Easy ... Extreme. */
const SIZES_BY_TIER = [[0], [0, 1], [1], [1, 2], [2, 3], [2, 3]];
/** The Options until the player changes them: every clue and tiling on, any size. */
const START: EndlessOptions = { mode: 'mix', off: [], pick: [], size: [0, SIZES.length - 1], tilings: [...TILINGS] };
const TOP = 6; // the range may reach Extreme, but only when it is pulled there

/** A tier's own boards ('auto') while the range holds all their sizes; else a size within the range, the tier's or the nearest. */
export function boardSizeFor(tier: number, range: [number, number] = [0, SIZES.length - 1]): BoardSize {
  const usual = SIZES_BY_TIER[tier - 1], one = range[0] === range[1];
  return !one && usual.every((s) => s >= range[0] && s <= range[1]) ? 'auto' : SIZES[sizeIn(range, usual)];
}

const spawnWorker = (): WorkerLike => new Worker(new URL('../workers/endless-worker.js', import.meta.url), { type: 'module' });
// a few workers with seeds of their own find a level of the tier sooner; one core is left to the page
const WORKERS = typeof navigator === 'undefined' ? 1 : Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));

/** One level made with `settings`: the first worker's level that hit the tier, else any other's. */
export function generateRaw(settings: EndlessSettings, { spawn = spawnWorker, workers = WORKERS, timeMs }: { spawn?: () => WorkerLike; workers?: number; timeMs?: number } = {}) {
  const tier: number = 'range' in settings ? tierIn(settings.range) : targetTier(Math.random, settings.difficulty);
  const how = {
    tier, timeMs, tilings: settings.tilings ?? ['hex'],
    ...('range' in settings ? { features: null, allow: settings.allow, pick: settings.pick, size: boardSizeFor(tier, settings.sizes) }
      : { features: [...settings.feats], size: settings.size ?? 'auto' }),
  };
  const running = new Set<WorkerLike>();
  const found: Generated[] = [];
  let settled = false, pending = 0;
  let resolve!: (g: Generated | null) => void;
  const promise = new Promise<Generated | null>((r) => { resolve = r; });
  const finish = (g: Generated | null) => {
    if (settled) return;
    settled = true;
    for (const w of running) w.terminate();
    running.clear();
    resolve(g);
  };
  const seed = () => Math.floor(Math.random() * 2 ** 31);
  const answered = (w: WorkerLike, level: Generated | null) => {
    if (settled || !running.delete(w)) return;
    w.terminate();
    pending--;
    if (level?.exact) return finish(level);
    if (level) found.push(level);
    if (!pending) finish(found[0] ?? null);
  };
  for (let i = 0; i < workers; i++) {
    try {
      const w = spawn();
      w.onmessage = (e) => { if (e.data.type === 'done') answered(w, e.data.level); };
      w.onerror = () => answered(w, null);
      running.add(w);
      pending++;
      w.postMessage({ ...how, seed: seed() });
    } catch { break; }
  }
  // no workers (tests, old browsers): on this thread, after the dialog is shown
  if (!pending) setTimeout(() => finish(makeEndless({ ...how, seed: seed(), timeMs: timeMs ?? 5000 }) as Generated | null), 0);
  return { promise, cancel: () => finish(null) };
}

export function createEndless(storage?: Storage, spawn: () => WorkerLike = spawnWorker, workers = WORKERS) {
  type Store = { n: number; range: TierRange; options: EndlessOptions; levels: HiveLevel[] };
  const parse = (s: any): Store => {
    if (s && typeof s === 'object') {
      // (a store from before Options: its tilings, and the clues of its last "Play custom", which was there then, wait under "Only my pick")
      const options = optionsOf(s.options ?? { pick: s.custom?.feats, tilings: s.tilings }, CUSTOM, START, SIZES.length);
      return { n: s.n | 0, range: rangeOf(s.range, TOP), options, levels: Array.isArray(s.levels) ? s.levels : [] };
    }
    return { n: 0, range: rangeOf(null), options: optionsOf(null, CUSTOM, START, SIZES.length), levels: [] };
  };
  const store = parse(null);
  const [version, setVersion] = createSignal(0);
  let spare: { key: string; job: { promise: Promise<Generated | null>; cancel(): void } } | null = null;
  // another tab's levels are added to those here; the range and the Options are the ones set last
  const shelf = openShelf(KEY, (stored) => {
    const s = parse(stored), { levels, more } = joinLevels(store.levels, s.levels, MAX_LEVELS);
    Object.assign(store, { n: Math.max(store.n, s.n), range: s.range, options: s.options, levels });
    setVersion((v) => v + 1);
    return more;
  }, storage);
  Object.assign(store, parse(shelf.read()));
  const persist = () => {
    shelf.write(store);
    setVersion((v) => v + 1);
  };
  // the same object every time: a page that shows a level must not take it for another one when the list changes
  const labelled = new WeakMap<HiveLevel, HiveLevel>();
  const withLabel = (l: HiveLevel): HiveLevel => {
    let made = labelled.get(l);
    if (!made) labelled.set(l, made = { ...l, label: labelOf(l) });
    return made;
  };
  function add(g: Generated): HiveLevel {
    shelf.catchUp();
    const { exact, ...level } = g;
    const def = { ...level, id: uuid(), n: ++store.n } as HiveLevel;
    store.levels.push(def);
    if (store.levels.length > MAX_LEVELS) store.levels.splice(0, store.levels.length - MAX_LEVELS);
    persist();
    return withLabel(def);
  }
  /** "New level": a tier from the range; clues, size and tilings as the Options say. */
  const random = (): EndlessSettings => {
    const { size, tilings } = store.options;
    return { range: [...store.range] as TierRange, ...featuresFrom(store.options, CUSTOM), sizes: [...size!], tilings: [...tilings!] };
  };
  return {
    random,
    /** What "New level" after a level makes: as the Options say at that moment, whatever the level was made with. */
    nextFor: random,
    range: (): TierRange => { version(); return [...store.range] as TierRange; },
    setRange(r: TierRange) { shelf.catchUp(); store.range = rangeOf(r, TOP); persist(); },
    /** The Options as they start (Reset), as a copy. */
    get start() { return optionsOf(null, CUSTOM, START); },
    options: (): EndlessOptions => { version(); return optionsOf(store.options, CUSTOM, START, SIZES.length); },
    setOptions(o: EndlessOptions) { shelf.catchUp(); store.options = optionsOf(o, CUSTOM, START, SIZES.length); persist(); },
    count: () => { version(); return store.levels.length; },
    /** Newest first. */
    list: (): HiveLevel[] => { version(); return store.levels.slice().reverse().map(withLabel); },
    find: (id: string) => { version(); const l = store.levels.find((x) => x.id === id); return l ? withLabel(l) : null; },
    /**
     * A new level made with `settings`. The next one, as "New level" would make it now, is made in the background while
     * this one is played; when the range or the Options ask for something else by then, it is thrown away.
     */
    generate(settings: EndlessSettings, opts: { timeMs?: number } = {}) {
      const key = JSON.stringify(settings);
      let job: { promise: Promise<Generated | null>; cancel(): void };
      if (spare && spare.key === key) job = spare.job;
      else { spare?.job.cancel(); job = generateRaw(settings, { ...opts, spawn, workers }); }
      spare = null;
      let cancelled = false;
      const promise = job.promise.then((g) => {
        if (!g || cancelled) return null;
        const level = add(g);
        if (!spare) {
          const next = random();
          spare = { key: JSON.stringify(next), job: generateRaw(next, { ...opts, spawn, workers: 1 }) };
        }
        return level;
      });
      return { promise, cancel: () => { cancelled = true; job.cancel(); } };
    },
  };
}

export type Endless = ReturnType<typeof createEndless>;
export const endless = createEndless();
