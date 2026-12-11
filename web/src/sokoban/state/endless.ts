// Endless mode: the list of generated levels (newest last in storage), the chosen generator settings, and
// generation through a web worker. Best scores and the flawless flag live in the normal save, keyed by level id.
import { createSignal } from 'solid-js';
import { DEFAULTS, generateLevel, targetTier } from '../core/endless-gen.js';
import { uuid } from '../../shared/uuid';
import type { EndlessSettings, LevelDef } from './types';

const KEY = 'games.sokoban.endless.v1';
const MAX_LEVELS = 1500; // oldest levels are dropped beyond this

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

export type GenParams = EndlessSettings & { w?: number; h?: number };
/** What the generator returns (core/endless-gen.js generateLevel). */
export type Generated = { rows: string[]; par: number; pushes: number; score: number; tier: number; label: string; used: string[]; exact: boolean };
export type RawJob = { promise: Promise<Generated | null>; cancel(): void };

// The first level that hits the target wins; if none does, the closest one (then the higher score, for hard targets).
// Not stored anywhere: the endless list adds what it gets (createEndless), the level editor puts it on its board.
export function generateRaw(settings: GenParams, { budgetMs = 7000, spawn = spawnWorker, workers = WORKERS }: { budgetMs?: number; spawn?: () => WorkerLike; workers?: number } = {}): RawJob {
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

export function createEndless(storage?: Storage, spawn: () => WorkerLike = spawnWorker, workers = WORKERS) {
  const defaults = DEFAULTS as EndlessSettings;
  const read = (): { n: number; levels: LevelDef[]; settings: EndlessSettings } => {
    try {
      const s = JSON.parse((storage ?? localStorage).getItem(KEY)!);
      if (s && typeof s === 'object') return { n: s.n | 0, levels: Array.isArray(s.levels) ? s.levels : [], settings: { ...defaults, ...s.settings } };
    } catch { /* ignore */ }
    return { n: 0, levels: [], settings: { ...defaults } };
  };
  const store = read();
  const [version, setVersion] = createSignal(0); // bumped on every change, so views follow
  const persist = () => {
    try { (storage ?? localStorage).setItem(KEY, JSON.stringify(store)); } catch { /* storage full or unavailable */ }
    setVersion((v) => v + 1);
  };

  function add(gen: any): LevelDef {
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

  return {
    settings: (): EndlessSettings => { version(); return { ...store.settings, feats: [...store.settings.feats] }; },
    setSettings(s: EndlessSettings) { store.settings = { ...defaults, ...s, feats: [...s.feats] }; persist(); },
    count: () => { version(); return store.levels.length; },
    /** Newest first, from `offset`, at most `limit` entries (lazy list). */
    page: (offset: number, limit: number) => store.levels.slice().reverse().slice(offset, offset + limit),
    find: (id: string) => store.levels.find((l) => l.id === id) ?? null,
    generate,
  };
}

export type Endless = ReturnType<typeof createEndless>;
export const endless = createEndless();
