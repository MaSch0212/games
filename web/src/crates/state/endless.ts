// Endless mode: the list of generated levels (newest last in storage), the difficulty range and the Options of "New
// level", and generation through a web worker. Best scores and the flawless flag live in the normal save, keyed by level id.
import { createSignal } from 'solid-js';
import { DIFFICULTIES, FEATURES, generateLevel, SIZES, targetTier } from '../core/endless-gen.js';
import { rangeOf, tierIn, type TierRange } from '../../shared/tier-range';
import { featuresFrom, optionsOf, sizeIn, type EndlessOptions } from '../../shared/hub/options';
import { joinLevels, openShelf } from '../../shared/tabs';
import { uuid } from '../../shared/uuid';
import type { EndlessSettings, LevelDef } from './types';

const KEY = 'games.crates.endless.v1';
const MAX_LEVELS = 1500; // oldest levels are dropped beyond this
/**
 * The sizes "New level" picks from per tier (Easy ... Master): small rooms for easy levels, larger ones for hard levels.
 * Measured (one thread, 7 s budget): every pair hits its tier; Large is slow below Expert (Hard: 2.6 s on average).
 */
export const SIZES_BY_TIER = [['small'], ['small', 'medium'], ['small', 'medium'], ['medium', 'large'], ['medium', 'large']];
/** The Options until the player changes them: everything on, Small to Large (Extra large only comes when chosen). */
const START: EndlessOptions = { mode: 'mix', off: [], pick: [], size: [0, 2] };

export type WorkerLike = {
  postMessage(msg: unknown): void;
  terminate(): void;
  onmessage: ((e: MessageEvent) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
};
export type Job = { promise: Promise<LevelDef | null>; cancel(): void };

const spawnWorker = (): WorkerLike => new Worker(new URL('../workers/endless-worker.js', import.meta.url), { type: 'module' });

// Each worker tries independently, so several of them find a hard level sooner. One core is left to the page.
const WORKERS = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));

/** What the generator returns (core/endless-gen.js generateLevel). */
export type Generated = { rows: string[]; par: number; pushes: number; score: number; tier: number; label: string; used: string[]; exact: boolean };
export type RawJob = { promise: Promise<Generated | null>; cancel(): void };

// The first level that hits the target wins; if none does, the closest one (then the higher score, for hard targets).
// Not stored anywhere: the endless list adds what it gets (createEndless), the level editor puts it on its board.
export function generateRaw(settings: EndlessSettings, { budgetMs = 7000, spawn = spawnWorker, workers = WORKERS }: { budgetMs?: number; spawn?: () => WorkerLike; workers?: number } = {}): RawJob {
  // drawn once for all workers: otherwise "mixed" would drift to easy levels, which are found first
  const target: number = targetTier(Math.random, settings.difficulty);
  const running = new Set<WorkerLike>();
  const results: any[] = [];
  let settled = false, pending = 0;
  let resolve!: (gen: Generated | null) => void;
  const promise = new Promise<Generated | null>((r) => { resolve = r; });
  const finish = (gen: unknown) => {
    if (settled) return;
    settled = true;
    for (const w of running) w.terminate();
    running.clear();
    resolve((gen as Generated) ?? null);
  };
  // no working worker: generate on the main thread
  const onMainThread = () => setTimeout(() => { if (!settled) finish(generateLevel(settings, { target, budgetMs: 4000 })); }, 0);
  const best = () => {
    const dist = (r: any) => Math.abs(r.tier - target);
    return results.sort((a, b) => dist(a) - dist(b) || (target >= 3 ? b.score - a.score : 0))[0];
  };
  let failed = 0;
  const answered = (w: WorkerLike, level: any) => {
    if (settled || !running.delete(w)) return;
    w.terminate();
    pending--;
    if (level?.exact) return finish(level);
    if (level) results.push(level);
    if (pending) return;
    if (results.length) finish(best());
    else if (failed === started) onMainThread();
    else finish(null);
  };
  let started = 0;
  const message = { params: { ...settings, feats: [...settings.feats] }, target, budgetMs };
  for (let i = 0; i < workers; i++) {
    try {
      const w = spawn();
      w.onmessage = (e) => { if (e.data.type !== 'progress') answered(w, e.data.level); };
      w.onerror = () => { failed++; answered(w, null); };
      running.add(w);
      started++;
      pending++;
      w.postMessage(message);
    } catch {
      break;
    }
  }
  if (!started) onMainThread();
  return { promise, cancel: () => finish(null) };
}

/** For a new level: a tier drawn from the range, then as the options say: a size within theirs that suits it (SIZES_BY_TIER), and the features. */
export function settingsFor(range: TierRange, options: EndlessOptions, rng = Math.random): EndlessSettings {
  const tier = tierIn(range, rng);
  const size = SIZES[sizeIn(options.size!, SIZES_BY_TIER[tier - 1].map((s) => SIZES.indexOf(s)), rng)];
  return { size, difficulty: DIFFICULTIES[tier], feats: [], mix: true, ...featuresFrom(options, FEATURES) };
}

export function createEndless(storage?: Storage, spawn: () => WorkerLike = spawnWorker, workers = WORKERS) {
  type Store = { n: number; levels: LevelDef[]; range: TierRange; options: EndlessOptions };
  const parse = (s: any): Store => {
    if (s && typeof s === 'object') {
      // (a store from before Options: the features of its last "Play custom", which was there then, wait under "Only my pick")
      const options = optionsOf(s.options ?? { pick: s.settings?.feats }, FEATURES, START);
      return { n: s.n | 0, levels: Array.isArray(s.levels) ? s.levels : [], range: rangeOf(s.range), options };
    }
    return { n: 0, levels: [], range: rangeOf(null), options: optionsOf(null, FEATURES, START) };
  };
  const store = parse(null);
  const [version, setVersion] = createSignal(0); // bumped on every change, so views follow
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

  function add(gen: any): LevelDef {
    shelf.catchUp();
    const n = ++store.n;
    const def = { id: uuid(), n, rows: gen.rows, par: gen.par, score: gen.score, tier: gen.tier, label: gen.label, mech: gen.used, ts: Date.now() };
    store.levels.push(def);
    if (store.levels.length > MAX_LEVELS) store.levels.splice(0, store.levels.length - MAX_LEVELS);
    persist();
    return def;
  }

  function generate(settings: EndlessSettings, { budgetMs = 7000 } = {}): Job {
    const job = generateRaw(settings, { budgetMs, spawn, workers });
    return { promise: job.promise.then((gen) => (gen ? add(gen) : null)), cancel: job.cancel };
  }

  const random = (rng = Math.random): EndlessSettings => settingsFor(store.range, store.options, rng);

  return {
    random,
    /** What "New level" after a level makes: as the Options say at that moment, whatever the level was made with. */
    nextFor: () => random(),
    range: (): TierRange => { version(); return [...store.range] as TierRange; },
    setRange(r: TierRange) { shelf.catchUp(); store.range = rangeOf(r); persist(); },
    /** The Options as they start (Reset), as a copy. */
    get start() { return optionsOf(null, FEATURES, START); },
    options: (): EndlessOptions => { version(); return optionsOf(store.options, FEATURES, START); },
    setOptions(o: EndlessOptions) { shelf.catchUp(); store.options = optionsOf(o, FEATURES, START); persist(); },
    count: () => { version(); return store.levels.length; },
    /** All of them, newest first. */
    list: (): LevelDef[] => { version(); return store.levels.slice().reverse(); },
    /** Newest first, from `offset`, at most `limit` entries (lazy list). */
    page: (offset: number, limit: number) => store.levels.slice().reverse().slice(offset, offset + limit),
    find: (id: string) => store.levels.find((l) => l.id === id) ?? null,
    generate,
  };
}

export type Endless = ReturnType<typeof createEndless>;
export const endless = createEndless();
