// Bubbles Endless mode: the generated levels (kept on this device, newest last in storage), the difficulty range of
// "New level", the last "Play custom" choice, and generation in web workers. Best scores and badges live in the normal save, keyed by level id.
import { createSignal } from 'solid-js';
import { uuid } from '../../shared/uuid';
import { generateLevel, targetTier } from '../core/endless-gen.js';
import { rangeOf, tierIn, type TierRange } from '../../shared/DifficultyRange';
import type { BubbleLevel } from '../levels';

const KEY = 'games.bubbles.endless.v1';
const MAX_LEVELS = 1000; // the oldest levels are dropped beyond this

export type Difficulty = 'mixed' | 'easy' | 'medium' | 'hard' | 'expert' | 'master';
/**
 * How a level is made. "New level": `range` (a tier drawn from it) and special bubbles by chance; "Play custom":
 * `difficulty` and `feats`, the special bubbles it may have (core/endless-gen.js CUSTOM; none: plain bubbles).
 */
export type EndlessSettings = { range: TierRange } | { difficulty: Difficulty; feats: string[] };
export type Custom = { difficulty: Difficulty; feats: string[] };
export type Job = { promise: Promise<BubbleLevel | null>; cancel(): void };
type WorkerLike = { postMessage(m: unknown): void; terminate(): void; onmessage: ((e: MessageEvent) => void) | null; onerror: ((e: ErrorEvent) => void) | null };
type Generated = Omit<BubbleLevel, 'id' | 'n'> & { exact: boolean };
const custom = (s: EndlessSettings): Custom | null => ('range' in s ? null : s);

const spawnWorker = (): WorkerLike => new Worker(new URL('../workers/endless-worker.js', import.meta.url), { type: 'module' });
// several workers find a level of the wanted tier sooner; one core is left to the page
const WORKERS = typeof navigator === 'undefined' ? 1 : Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));

/**
 * One level made with `settings`: the first exact hit of any worker (a level that passed every check), else the best of
 * the others. `budgetMs`: each worker's time (default: the tier's, core/endless-gen.js ENDLESS).
 */
export function generateRaw(settings: EndlessSettings, { budgetMs, spawn = spawnWorker, workers = WORKERS }: { budgetMs?: number; spawn?: () => WorkerLike; workers?: number } = {}) {
  const own = custom(settings);
  const target = own ? targetTier(Math.random, own.difficulty) : tierIn((settings as { range: TierRange }).range); // drawn once for all workers
  const choice = own ? [...own.feats] : null;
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
  const onMainThread = () => setTimeout(() => finish(generateLevel({ target, seed0: seed(), choice, budgetMs: Math.min(budgetMs ?? 3000, 3000) }) as Generated | null), 0);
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
      w.postMessage({ target, budgetMs, seed0: seed(), choice });
    } catch {
      break;
    }
  }
  if (!started) onMainThread();
  return { promise, cancel: () => finish(null) };
}

export function createEndless(storage?: Storage, spawn: () => WorkerLike = spawnWorker, workers = WORKERS) {
  // custom: the last "Play custom" choice (shown in its dialog next time); range: the tiers "New level" draws from
  type Store = { n: number; custom: Custom; range: TierRange; levels: BubbleLevel[] };
  const fresh = (): Custom => ({ difficulty: 'mixed', feats: [] });
  const read = (): Store => {
    try {
      const s = JSON.parse((storage ?? localStorage).getItem(KEY)!);
      if (s && typeof s === 'object') {
        const c = s.custom && typeof s.custom === 'object' ? { difficulty: s.custom.difficulty || 'mixed', feats: Array.isArray(s.custom.feats) ? s.custom.feats : [] } : fresh();
        return { n: s.n | 0, custom: c, range: rangeOf(s.range), levels: Array.isArray(s.levels) ? s.levels : [] };
      }
    } catch { /* ignore */ }
    return { n: 0, custom: fresh(), range: rangeOf(null), levels: [] };
  };
  const store = read();
  const [version, setVersion] = createSignal(0); // bumped on every change, so views follow
  /** The next level, made in the background (see generate). */
  let spare: { key: string; job: { promise: Promise<Generated | null>; cancel(): void } } | null = null;
  const persist = () => {
    try { (storage ?? localStorage).setItem(KEY, JSON.stringify(store)); } catch { /* full or unavailable */ }
    setVersion((v) => v + 1);
  };
  function add(g: Generated, own: Custom | null): BubbleLevel {
    const { exact, ...level } = g;
    const def: BubbleLevel = { ...level, id: uuid(), n: ++store.n, ...(own && { custom: { difficulty: own.difficulty, feats: [...own.feats] } }) };
    store.levels.push(def);
    if (store.levels.length > MAX_LEVELS) store.levels.splice(0, store.levels.length - MAX_LEVELS);
    persist();
    return def;
  }
  return {
    /** "New level": a tier from the range, special bubbles by chance. */
    random: (): EndlessSettings => ({ range: [...store.range] as TierRange }),
    /** What "New level" on the win screen of `def` makes: another like it if it came from "Play custom", else `random`. */
    nextFor: (def: BubbleLevel): EndlessSettings => (def.custom ? { difficulty: def.custom.difficulty as Difficulty, feats: [...def.custom.feats] } : { range: [...store.range] as TierRange }),
    range: (): TierRange => { version(); return [...store.range] as TierRange; },
    setRange(r: TierRange) { store.range = rangeOf(r); persist(); },
    /** The last "Play custom" choice. */
    custom: (): Custom => { version(); return { difficulty: store.custom.difficulty, feats: [...store.custom.feats] }; },
    setCustom(c: Custom) { store.custom = { difficulty: c.difficulty, feats: [...c.feats] }; persist(); },
    count: () => { version(); return store.levels.length; },
    /** Newest first. */
    list: (): BubbleLevel[] => { version(); return store.levels.slice().reverse(); },
    find: (id: string) => { version(); return store.levels.find((l) => l.id === id) ?? null; },
    /**
     * A new level made with `settings`. The next one with the same settings is made in the background as soon as this
     * one is there (while it is played), with half the workers, so "New level" is usually ready at once.
     */
    generate(settings: EndlessSettings, opts: { budgetMs?: number } = {}): Job {
      const key = JSON.stringify(settings);
      const own = custom(settings);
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
        const level = add(g, own);
        if (!spare) spare = { key, job: generateRaw(settings, { ...opts, spawn, workers: Math.max(1, Math.floor(workers / 2)) }) };
        return level;
      });
      return { promise, cancel: () => { cancelled = true; job.cancel(); } };
    },
  };
}

export type Endless = ReturnType<typeof createEndless>;
export const endless = createEndless();
