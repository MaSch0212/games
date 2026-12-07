// Endless mode: the list of generated levels (newest last in storage), the chosen generator settings, and
// generation through a web worker. Best scores and the flawless flag live in the normal save, keyed by level id.
import { createSignal } from 'solid-js';
import { DEFAULTS, generateLevel } from '../core/endless-gen.js';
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

export function createEndless(storage?: Storage, spawn: () => WorkerLike = spawnWorker) {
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
    const def = { id: 'e' + n, n, rows: gen.rows, par: gen.par, score: gen.score, tier: gen.tier, label: gen.label, mech: gen.used, ts: Date.now() };
    store.levels.push(def);
    if (store.levels.length > MAX_LEVELS) store.levels.splice(0, store.levels.length - MAX_LEVELS);
    persist();
    return def;
  }

  function generate(settings: EndlessSettings, { budgetMs = 7000 } = {}): Job {
    let worker: WorkerLike | null = null, settled = false;
    let resolve!: (def: LevelDef | null) => void;
    const promise = new Promise<LevelDef | null>((r) => { resolve = r; });
    const finish = (gen: unknown) => {
      if (settled) return;
      settled = true;
      worker?.terminate();
      resolve(gen ? add(gen) : null);
    };
    // no worker support: generate on the main thread
    const onMainThread = () => setTimeout(() => { if (!settled) finish(generateLevel(settings, { budgetMs: 4000 })); }, 0);
    try {
      worker = spawn();
      worker.onmessage = (e) => { if (e.data.type !== 'progress') finish(e.data.level); };
      worker.onerror = () => { worker?.terminate(); worker = null; onMainThread(); };
      worker.postMessage({ params: { ...settings, feats: [...settings.feats] }, budgetMs });
    } catch {
      onMainThread();
    }
    return { promise, cancel: () => finish(null) };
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
