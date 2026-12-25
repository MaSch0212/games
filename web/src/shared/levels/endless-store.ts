// The Endless mode's store, for every game whose generator runs on its own thread (Bubbles, Jewels): the generated levels
// (kept on this device, newest last in storage), the difficulty range and the Options of "New level", and generation in
// web workers. Best scores and badges live in the normal save, keyed by level id.
import { createSignal } from 'solid-js';
import { featuresFrom, optionsOf, type EndlessOptions } from '../hub/options';
import { joinLevels, openShelf } from '../tabs';
import { rangeOf, tierIn, type TierRange } from '../tier-range';
import { uuid } from '../uuid';

const MAX_LEVELS = 1000; // the oldest levels are dropped beyond this

/** How "New level" makes one: a tier drawn from `range`, features by chance, from `allow` when some are off, or from `pick` alone (the Options). */
export type NewLevel = { range: TierRange; allow?: string[]; pick?: string[] };
export type Job<L> = { promise: Promise<L | null>; cancel(): void };
export type WorkerLike = { postMessage(m: unknown): void; terminate(): void; onmessage: ((e: MessageEvent) => void) | null; onerror: ((e: ErrorEvent) => void) | null };
type Made<L> = Omit<L, 'id' | 'n'> & { exact: boolean; q?: number };

/** `S`: what a level can be made with; every game has at least NewLevel. */
export type EndlessGame<L, S> = {
  /** where it is kept */
  key: string;
  /** what the Options offer */
  features: string[];
  /** a worker that answers { type: 'done', level }: `exact` says it is just what was asked for, `q` how good it is */
  spawn: () => WorkerLike;
  /** the same on the page's own thread, where workers do not run */
  generate: (ask: any) => unknown;
  /** what the workers are told: the tier drawn (once for all of them) and where the features come from */
  ask: (how: S | NewLevel) => { target: number };
  /** the Options of a store from before there were any */
  before?: (stored: any) => unknown;
};
/** What the workers are told for "New level". */
export const askNew = ({ range, allow, pick }: NewLevel) => ({ target: tierIn(range), allow, pick });

/** The Options until the player changes them: everything on. */
const START: EndlessOptions = { mode: 'mix', off: [], pick: [] };
// several workers find a level of the wanted tier sooner; one core is left to the page
const WORKERS = typeof navigator === 'undefined' ? 1 : Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));

/**
 * One level made with `how`: the first exact hit of any worker (a level that passed every check), else the best of the
 * others. `budgetMs`: each worker's time (default: the game's own).
 */
function generateRaw<L, S>(game: EndlessGame<L, S>, how: S | NewLevel, { budgetMs, workers }: { budgetMs?: number; workers: number }) {
  const ask = game.ask(how);
  const running = new Set<WorkerLike>();
  const found: Made<L>[] = [];
  let settled = false, pending = 0, started = 0, failed = 0;
  let resolve!: (g: Made<L> | null) => void;
  const promise = new Promise<Made<L> | null>((r) => { resolve = r; });
  const finish = (g: Made<L> | null) => {
    if (settled) return;
    settled = true;
    for (const w of running) w.terminate();
    running.clear();
    resolve(g);
  };
  const seed = () => Math.floor(Math.random() * 2 ** 31);
  const onMainThread = () => setTimeout(() => finish(game.generate({ ...ask, seed0: seed(), budgetMs: Math.min(budgetMs ?? 3000, 3000) }) as Made<L> | null), 0);
  const answered = (w: WorkerLike, level: Made<L> | null) => {
    if (settled || !running.delete(w)) return;
    w.terminate();
    pending--;
    if (level?.exact) return finish(level);
    if (level) found.push(level);
    if (pending) return;
    if (found.length) finish(found.sort((a, b) => (b.q ?? 0) - (a.q ?? 0))[0]);
    else if (failed === started) onMainThread();
    else finish(null);
  };
  for (let i = 0; i < workers; i++) {
    try {
      const w = game.spawn();
      w.onmessage = (e) => { if (e.data.type === 'done') answered(w, e.data.level); };
      w.onerror = () => { failed++; answered(w, null); };
      running.add(w);
      started++;
      pending++;
      w.postMessage({ ...ask, budgetMs, seed0: seed() });
    } catch {
      break;
    }
  }
  if (!started) onMainThread();
  return { promise, cancel: () => finish(null) };
}

export function createEndlessStore<L extends { id: string; n?: number }, S = NewLevel>(game: EndlessGame<L, S>, storage?: Storage, workers = WORKERS) {
  const { key: KEY, features } = game;
  type Store = { n: number; range: TierRange; options: EndlessOptions; levels: L[] };
  const parse = (s: any): Store => {
    if (s && typeof s === 'object') {
      const options = optionsOf(s.options ?? game.before?.(s), features, START);
      return { n: s.n | 0, range: rangeOf(s.range), options, levels: Array.isArray(s.levels) ? s.levels : [] };
    }
    return { n: 0, range: rangeOf(null), options: optionsOf(null, features, START), levels: [] };
  };
  const store = parse(null);
  const [version, setVersion] = createSignal(0); // bumped on every change, so views follow
  /** The next level, made in the background (see generate). */
  let spare: { key: string; job: { promise: Promise<Made<L> | null>; cancel(): void } } | null = null;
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
  function add(g: Made<L>): L {
    shelf.catchUp();
    const { exact, ...level } = g;
    const def = { ...level, id: uuid(), n: ++store.n } as unknown as L;
    store.levels.push(def);
    if (store.levels.length > MAX_LEVELS) store.levels.splice(0, store.levels.length - MAX_LEVELS);
    persist();
    return def;
  }
  /** "New level": a tier from the range, special bubbles as the Options say. */
  const random = (): NewLevel => ({ range: [...store.range] as TierRange, ...featuresFrom(store.options, features) });
  return {
    random,
    /** What "New level" after a level makes: as the Options say at that moment, whatever the level was made with. */
    nextFor: random,
    range: (): TierRange => { version(); return [...store.range] as TierRange; },
    setRange(r: TierRange) { shelf.catchUp(); store.range = rangeOf(r); persist(); },
    /** The Options as they start (Reset), as a copy. */
    get start() { return optionsOf(null, features, START); },
    options: (): EndlessOptions => { version(); return optionsOf(store.options, features, START); },
    setOptions(o: EndlessOptions) { shelf.catchUp(); store.options = optionsOf(o, features, START); persist(); },
    count: () => { version(); return store.levels.length; },
    /** Newest first. */
    list: (): L[] => { version(); return store.levels.slice().reverse(); },
    find: (id: string) => { version(); return store.levels.find((l) => l.id === id) ?? null; },
    /**
     * A new level made with `settings`. The next one, as "New level" would make it now, is made in the background as soon
     * as this one is there (while it is played), with half the workers, so "New level" is usually ready at once. When
     * the range or the Options ask for something else by then, it is thrown away.
     */
    generate(settings: S | NewLevel, opts: { budgetMs?: number } = {}): Job<L> {
      const key = JSON.stringify(settings);
      let job: { promise: Promise<Made<L> | null>; cancel(): void };
      if (spare && spare.key === key) job = spare.job;
      else {
        spare?.job.cancel();
        job = generateRaw(game, settings, { ...opts, workers });
      }
      spare = null;
      let cancelled = false;
      const promise = job.promise.then((g) => {
        if (!g || cancelled) return null;
        const level = add(g);
        if (!spare) {
          const next = random();
          spare = { key: JSON.stringify(next), job: generateRaw(game, next, { ...opts, workers: Math.max(1, Math.floor(workers / 2)) }) };
        }
        return level;
      });
      return { promise, cancel: () => { cancelled = true; job.cancel(); } };
    },
  };
}
