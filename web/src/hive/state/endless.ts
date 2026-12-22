// Hive Endless: the generated levels (kept on this device), the difficulty range of "New level", the last "Play
// custom" choice, and generation in web workers. Results live in the normal save, keyed by level id.
import { createSignal } from 'solid-js';
import { rangeOf, tierIn, type TierRange } from '../../shared/DifficultyRange';
import { uuid } from '../../shared/uuid';
import { TIERS } from '../core/classify.js';
import { makeEndless, SIZE_CHOICES, targetTier, TILINGS } from '../core/endless.js';
import type { HiveLevel } from '../levels';

const KEY = 'games.hive.endless.v1';
const MAX_LEVELS = 1000;

export type Difficulty = 'mixed' | 'easy' | 'medium' | 'hard' | 'expert' | 'master' | 'extreme';
export type BoardSize = 'auto' | 'small' | 'medium' | 'large' | 'huge';
/** "New level": a tier from `range`, features by chance; "Play custom": `difficulty`, `feats` and the comb's `size`. Both: the tilings on. */
export type Custom = { difficulty: Difficulty; feats: string[]; size?: BoardSize };
export type EndlessSettings = ({ range: TierRange } | Custom) & { tilings?: string[] };
type WorkerLike = { postMessage(m: unknown): void; terminate(): void; onmessage: ((e: MessageEvent) => void) | null; onerror: ((e: ErrorEvent) => void) | null };
type Generated = Omit<HiveLevel, 'id' | 'n' | 'label'> & { exact: boolean };
const own = (s: EndlessSettings): Custom | null => ('range' in s ? null : s);

const spawnWorker = (): WorkerLike => new Worker(new URL('../workers/endless-worker.js', import.meta.url), { type: 'module' });
// a few workers with seeds of their own find a level of the tier sooner; one core is left to the page
const WORKERS = typeof navigator === 'undefined' ? 1 : Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));

/** One level made with `settings`: the first worker's level that hit the tier, else any other's. */
export function generateRaw(settings: EndlessSettings, { spawn = spawnWorker, workers = WORKERS, timeMs }: { spawn?: () => WorkerLike; workers?: number; timeMs?: number } = {}) {
  const c = own(settings);
  const tier = c ? targetTier(Math.random, c.difficulty) : tierIn((settings as { range: TierRange }).range);
  const features = c ? [...c.feats] : null, tilings = settings.tilings ?? ['hex'], size = c?.size ?? 'auto';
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
      w.postMessage({ tier, features, seed: seed(), timeMs, tilings, size });
    } catch { break; }
  }
  // no workers (tests, old browsers): on this thread, after the dialog is shown
  if (!pending) setTimeout(() => finish(makeEndless({ tier, features, seed: seed(), timeMs: timeMs ?? 5000, tilings, size }) as Generated | null), 0);
  return { promise, cancel: () => finish(null) };
}

export function createEndless(storage?: Storage, spawn: () => WorkerLike = spawnWorker, workers = WORKERS) {
  type Store = { n: number; custom: Custom; range: TierRange; tilings: string[]; levels: HiveLevel[] };
  // (all three on until the player switches one off; a save from before tilings has none)
  const tilingsOf = (t: unknown): string[] => { const l = Array.isArray(t) ? TILINGS.filter((x) => t.includes(x)) : []; return l.length ? l : [...TILINGS]; };
  const fresh = (): Custom => ({ difficulty: 'mixed', feats: [], size: 'auto' });
  const sizeOf = (s: unknown): BoardSize => ((SIZE_CHOICES as string[]).includes(s as string) ? (s as BoardSize) : 'auto');
  const read = (): Store => {
    try {
      const s = JSON.parse((storage ?? localStorage).getItem(KEY)!);
      if (s && typeof s === 'object') {
        const c = s.custom && typeof s.custom === 'object' ? { difficulty: s.custom.difficulty || 'mixed', feats: Array.isArray(s.custom.feats) ? s.custom.feats : [], size: sizeOf(s.custom.size) } : fresh();
        return { n: s.n | 0, custom: c, range: rangeOf(s.range), tilings: tilingsOf(s.tilings), levels: Array.isArray(s.levels) ? s.levels : [] };
      }
    } catch { /* ignore */ }
    return { n: 0, custom: fresh(), range: rangeOf(null), tilings: [...TILINGS], levels: [] };
  };
  const store = read();
  const [version, setVersion] = createSignal(0);
  let spare: { key: string; job: { promise: Promise<Generated | null>; cancel(): void } } | null = null;
  const persist = () => {
    try { (storage ?? localStorage).setItem(KEY, JSON.stringify(store)); } catch { /* full or unavailable */ }
    setVersion((v) => v + 1);
  };
  const withLabel = (l: HiveLevel): HiveLevel => ({ ...l, label: l.extreme ? 'extreme' : TIERS[l.tier - 1] });
  function add(g: Generated, c: Custom | null): HiveLevel {
    const { exact, ...level } = g;
    const def = { ...level, id: uuid(), n: ++store.n, ...(c && { custom: { difficulty: c.difficulty, feats: [...c.feats], size: c.size ?? 'auto' } }) } as HiveLevel;
    store.levels.push(def);
    if (store.levels.length > MAX_LEVELS) store.levels.splice(0, store.levels.length - MAX_LEVELS);
    persist();
    return withLabel(def);
  }
  return {
    random: (): EndlessSettings => ({ range: [...store.range] as TierRange }),
    /** What "New level" on the win screen makes: another like it if it came from "Play custom", else `random`. */
    nextFor: (def: HiveLevel): EndlessSettings => (def.custom ? { difficulty: def.custom.difficulty as Difficulty, feats: [...def.custom.feats], size: sizeOf(def.custom.size) } : { range: [...store.range] as TierRange }),
    range: (): TierRange => { version(); return [...store.range] as TierRange; },
    setRange(r: TierRange) { store.range = rangeOf(r); persist(); },
    custom: (): Custom => { version(); return { difficulty: store.custom.difficulty, feats: [...store.custom.feats], size: sizeOf(store.custom.size) }; },
    setCustom(c: Custom) { store.custom = { difficulty: c.difficulty, feats: [...c.feats], size: sizeOf(c.size) }; persist(); },
    /** The tilings on (hexagons, octagons, blocks), shared by "New level" and "Play custom"; at least one stays on. */
    tilings: (): string[] => { version(); return [...store.tilings]; },
    setTilings(list: string[]) { if (!list.some((t) => TILINGS.includes(t))) return; store.tilings = tilingsOf(list); persist(); },
    count: () => { version(); return store.levels.length; },
    /** Newest first. */
    list: (): HiveLevel[] => { version(); return store.levels.slice().reverse().map(withLabel); },
    find: (id: string) => { version(); const l = store.levels.find((x) => x.id === id); return l ? withLabel(l) : null; },
    /** A new level; the next one with the same settings is made in the background while this one is played. */
    generate(given: EndlessSettings, opts: { timeMs?: number } = {}) {
      const settings = given.tilings ? given : { ...given, tilings: [...store.tilings] };
      const key = JSON.stringify(settings);
      const c = own(settings);
      let job: { promise: Promise<Generated | null>; cancel(): void };
      if (spare && spare.key === key) job = spare.job;
      else { spare?.job.cancel(); job = generateRaw(settings, { ...opts, spawn, workers }); }
      spare = null;
      let cancelled = false;
      const promise = job.promise.then((g) => {
        if (!g || cancelled) return null;
        const level = add(g, c);
        if (!spare) spare = { key, job: generateRaw(settings, { ...opts, spawn, workers: 1 }) };
        return level;
      });
      return { promise, cancel: () => { cancelled = true; job.cancel(); } };
    },
  };
}

export type Endless = ReturnType<typeof createEndless>;
export const endless = createEndless();
