// Bubbles Endless mode: the generated levels (kept on this device, newest last in storage), the difficulty range and
// the Options of "New level", and generation in web workers. Best scores and badges live in the normal save, keyed by level id.
import { createSignal } from 'solid-js';
import { featuresFrom, optionsOf, type EndlessOptions } from '../../shared/hub/options';
import { joinLevels, openShelf } from '../../shared/tabs';
import { uuid } from '../../shared/uuid';
import { CUSTOM, generateLevel, targetTier } from '../core/endless-gen.js';
import { rangeOf, tierIn, type TierRange } from '../../shared/tier-range';
import type { BubbleLevel } from '../levels';

const KEY = 'games.bubbles.endless.v1';
const MAX_LEVELS = 1000; // the oldest levels are dropped beyond this

export type Difficulty = 'mixed' | 'easy' | 'medium' | 'hard' | 'expert' | 'master';
/**
 * How a level is made. "New level": `range` (a tier drawn from it) and special bubbles by chance, from `allow` when some
 * are off, or from `pick` alone (the Options; core/endless-gen.js lightCandidate). `Custom`, a choice made by hand:
 * `difficulty` and `feats`, the special bubbles it may have (core/endless-gen.js CUSTOM; none: plain bubbles).
 */
export type Custom = { difficulty: Difficulty; feats: string[] };
export type EndlessSettings = { range: TierRange; allow?: string[]; pick?: string[] } | Custom;
export type Job = { promise: Promise<BubbleLevel | null>; cancel(): void };
type WorkerLike = { postMessage(m: unknown): void; terminate(): void; onmessage: ((e: MessageEvent) => void) | null; onerror: ((e: ErrorEvent) => void) | null };
type Generated = Omit<BubbleLevel, 'id' | 'n'> & { exact: boolean };
/** The Options until the player changes them: every special bubble on. */
const START: EndlessOptions = { mode: 'mix', off: [], pick: [] };

const spawnWorker = (): WorkerLike => new Worker(new URL('../workers/endless-worker.js', import.meta.url), { type: 'module' });
// several workers find a level of the wanted tier sooner; one core is left to the page
const WORKERS = typeof navigator === 'undefined' ? 1 : Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));

/**
 * One level made with `settings`: the first exact hit of any worker (a level that passed every check), else the best of
 * the others. `budgetMs`: each worker's time (default: the tier's, core/endless-gen.js ENDLESS).
 */
export function generateRaw(settings: EndlessSettings, { budgetMs, spawn = spawnWorker, workers = WORKERS }: { budgetMs?: number; spawn?: () => WorkerLike; workers?: number } = {}) {
  const target = 'range' in settings ? tierIn(settings.range) : targetTier(Math.random, settings.difficulty); // drawn once for all workers
  const from = 'range' in settings ? { choice: null, allow: settings.allow, pick: settings.pick } : { choice: [...settings.feats] };
  const running = new Set<WorkerLike>();
  const found: Generated[] = [];
  let settled = false, pending = 0, started = 0, failed = 0;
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
  const onMainThread = () => setTimeout(() => finish(generateLevel({ target, seed0: seed(), ...from, budgetMs: Math.min(budgetMs ?? 3000, 3000) }) as Generated | null), 0);
  const answered = (w: WorkerLike, level: Generated | null) => {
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
      const w = spawn();
      w.onmessage = (e) => { if (e.data.type === 'done') answered(w, e.data.level); };
      w.onerror = () => { failed++; answered(w, null); };
      running.add(w);
      started++;
      pending++;
      w.postMessage({ target, budgetMs, seed0: seed(), ...from });
    } catch {
      break;
    }
  }
  if (!started) onMainThread();
  return { promise, cancel: () => finish(null) };
}

export function createEndless(storage?: Storage, spawn: () => WorkerLike = spawnWorker, workers = WORKERS) {
  type Store = { n: number; range: TierRange; options: EndlessOptions; levels: BubbleLevel[] };
  const parse = (s: any): Store => {
    if (s && typeof s === 'object') {
      // (a store from before Options: the special bubbles of its last "Play custom", which was there then, wait under "Only my pick")
      const options = optionsOf(s.options ?? { pick: s.custom?.feats }, CUSTOM, START);
      return { n: s.n | 0, range: rangeOf(s.range), options, levels: Array.isArray(s.levels) ? s.levels : [] };
    }
    return { n: 0, range: rangeOf(null), options: optionsOf(null, CUSTOM, START), levels: [] };
  };
  const store = parse(null);
  const [version, setVersion] = createSignal(0); // bumped on every change, so views follow
  /** The next level, made in the background (see generate). */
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
  function add(g: Generated): BubbleLevel {
    shelf.catchUp();
    const { exact, ...level } = g;
    const def: BubbleLevel = { ...level, id: uuid(), n: ++store.n };
    store.levels.push(def);
    if (store.levels.length > MAX_LEVELS) store.levels.splice(0, store.levels.length - MAX_LEVELS);
    persist();
    return def;
  }
  /** "New level": a tier from the range, special bubbles as the Options say. */
  const random = (): EndlessSettings => ({ range: [...store.range] as TierRange, ...featuresFrom(store.options, CUSTOM) });
  return {
    random,
    /** What "New level" after a level makes: as the Options say at that moment, whatever the level was made with. */
    nextFor: random,
    range: (): TierRange => { version(); return [...store.range] as TierRange; },
    setRange(r: TierRange) { shelf.catchUp(); store.range = rangeOf(r); persist(); },
    /** The Options as they start (Reset), as a copy. */
    get start() { return optionsOf(null, CUSTOM, START); },
    options: (): EndlessOptions => { version(); return optionsOf(store.options, CUSTOM, START); },
    setOptions(o: EndlessOptions) { shelf.catchUp(); store.options = optionsOf(o, CUSTOM, START); persist(); },
    count: () => { version(); return store.levels.length; },
    /** Newest first. */
    list: (): BubbleLevel[] => { version(); return store.levels.slice().reverse(); },
    find: (id: string) => { version(); return store.levels.find((l) => l.id === id) ?? null; },
    /**
     * A new level made with `settings`. The next one, as "New level" would make it now, is made in the background as soon
     * as this one is there (while it is played), with half the workers, so "New level" is usually ready at once. When
     * the range or the Options ask for something else by then, it is thrown away.
     */
    generate(settings: EndlessSettings, opts: { budgetMs?: number } = {}): Job {
      const key = JSON.stringify(settings);
      let job: { promise: Promise<Generated | null>; cancel(): void };
      if (spare && spare.key === key) job = spare.job;
      else {
        spare?.job.cancel();
        job = generateRaw(settings, { ...opts, spawn, workers });
      }
      spare = null;
      let cancelled = false;
      const promise = job.promise.then((g) => {
        if (!g || cancelled) return null;
        const level = add(g);
        if (!spare) {
          const next = random();
          spare = { key: JSON.stringify(next), job: generateRaw(next, { ...opts, spawn, workers: Math.max(1, Math.floor(workers / 2)) }) };
        }
        return level;
      });
      return { promise, cancel: () => { cancelled = true; job.cancel(); } };
    },
  };
}

export type Endless = ReturnType<typeof createEndless>;
export const endless = createEndless();
