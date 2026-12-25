// The Hive levels the player built in the editor, as Bubbles' (web/src/bubbles/state/mine.ts): kept on the device and,
// when signed in, synced with the account (/api/hive/levels/mine). Per level the newer edit wins, a deletion is kept as
// a marker so other devices learn of it, and a published level never changes again. Publishing needs the server (and
// an account); everything else works offline.
import { createEffect, createRoot, createSignal, on } from 'solid-js';
import { refreshAccount, signedIn, signedOutElsewhere } from '../../shared/account';
import { synced } from '../../shared/synced';
import { openShelf } from '../../shared/tabs';
import { uuid } from '../../shared/uuid';
import { TIERS } from '../core/classify.js';
import { setWorkshop } from '../achievements';
import type { HiveLevel } from '../levels';
import { sharedLevels } from './shared';

const KEY = 'games.hive.mine.v1';
const API = '/api/hive/levels';
const DELAY = 1500;
/** The tier names as the server keeps them (core/check.js LABELS). */
const LABELS = TIERS.map((x: string) => x[0].toUpperCase() + x.slice(1));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

type Line = [number, number, string, string];
/** The comb of a level: what the editor changes. */
export type Layout = { w: number; h: number; rows: string[]; marks: string[]; lines: Line[]; patches?: string[]; tiling?: 'oct' | 'blocks'; blocks?: string[] };

/** What the editor's check found (core/check.js), as kept with the level (and as the server takes it). */
export type HiveCheck =
  | { status: 'ok'; tier: number; label: string; stars: number[]; par: number; features: string[] }
  | { status: 'unsolvable' | 'unknown' | 'invalid' };

export type MyHiveLevel = Layout & {
  id: string;
  name: string;
  check?: HiveCheck;
  /** this device's clock in milliseconds at the last change: the newer edit wins when syncing */
  updatedAt: number;
  deleted?: boolean;
  /** set once published: the level can no longer be changed */
  publishedAt?: string;
  author?: string;
  /** made from a level the player did not build from scratch; never taken away again */
  copied?: boolean;
};

export type PublishResult = 'ok' | 'offline' | 'signin' | 'refused' | 'error';

// a level without patches keeps the key it had before there were patches, a hexagon level the key from before tilings
const layoutKey = (l: Layout) => JSON.stringify([l.w, l.h, l.rows, l.marks, l.lines, ...(l.patches ? [l.patches] : []), ...(l.tiling ? [l.tiling, l.blocks ?? []] : [])]);
const strings = (a: unknown, n: number) => Array.isArray(a) && a.length === n && a.every((r) => typeof r === 'string');
const copyLayout = (l: Layout): Layout => ({
  w: l.w, h: l.h, rows: [...l.rows], marks: [...l.marks], lines: l.lines.map((x) => [...x] as Line), ...(l.patches ? { patches: [...l.patches] } : {}),
  ...(l.tiling ? { tiling: l.tiling } : {}), ...(l.blocks ? { blocks: [...l.blocks] } : {}),
});

function isLevel(x: unknown): x is MyHiveLevel {
  const l = x as MyHiveLevel;
  return !!l && typeof l.id === 'string' && UUID.test(l.id) && typeof l.name === 'string' && Number.isInteger(l.w) && l.w >= 1 &&
    Number.isInteger(l.h) && l.h >= 1 && strings(l.rows, l.h) && strings(l.marks, l.h) && (l.patches === undefined || strings(l.patches, l.h)) &&
    (l.tiling === undefined || l.tiling === 'oct' || l.tiling === 'blocks') && (l.blocks === undefined || strings(l.blocks, l.h)) && typeof l.updatedAt === 'number';
}

/** A level as stored or received, with a check that makes sense (or none: "unknown" is the server's word for none). */
function normal(l: MyHiveLevel): MyHiveLevel {
  const c = l.check as unknown as (Partial<Extract<HiveCheck, { status: 'ok' }>> & { status?: string }) | undefined;
  const out: MyHiveLevel = { ...l, lines: Array.isArray(l.lines) ? l.lines.filter((x) => Array.isArray(x) && x.length === 4) : [] };
  if (out.copied !== true) delete out.copied;
  if (!c || typeof c !== 'object' || !['ok', 'unsolvable', 'invalid'].includes(c.status!)) delete out.check;
  else if (c.status === 'ok') {
    if (!(Number.isInteger(c.tier) && c.tier! >= 1 && c.tier! <= 5 && Number.isInteger(c.par) && c.par! >= 1 && Array.isArray(c.stars) && c.stars.length === 2)) delete out.check;
    else out.check = { status: 'ok', tier: c.tier!, label: LABELS[c.tier! - 1], stars: [...c.stars], par: c.par!, features: Array.isArray(c.features) ? c.features : [] };
  } else out.check = { status: c.status as unknown as 'unsolvable' | 'invalid' };
  return out;
}

/** The level as the game plays it, or null while it cannot be won without a guess. */
export function playable(l: Pick<MyHiveLevel, 'id' | 'name' | 'check'> & Layout): (HiveLevel & { name: string }) | null {
  const c = l.check;
  if (!c || c.status !== 'ok') return null;
  return {
    id: l.id, w: l.w, h: l.h, rows: l.rows, marks: l.marks, lines: l.lines, ...(l.patches ? { patches: l.patches } : {}), ...(l.tiling ? { tiling: l.tiling } : {}), ...(l.blocks ? { blocks: l.blocks } : {}), tier: c.tier, label: TIERS[c.tier - 1],
    stars: [c.stars[0], c.stars[1]], par: c.par, features: c.features, name: l.name,
  };
}

export function createMine(storage?: Storage, fetcher: () => typeof fetch = () => fetch) {
  const parse = (stored: unknown): MyHiveLevel[] => (Array.isArray(stored) ? stored.filter(isLevel).map(normal) : []);
  let levels: MyHiveLevel[] = [];
  const [version, setVersion] = createSignal(0);
  const listeners = new Set<() => void>();
  const write = () => { shelf.catchUp(); shelf.write(levels); setVersion((v) => v + 1); };
  const changed = () => { write(); listeners.forEach((f) => f()); };
  // never two changes in the same millisecond: the server keeps the newer one
  let last = 0;
  /** The time of a change; `after`: that of what it changes, which another device's faster clock may have set. */
  const clock = (after = 0) => (last = Math.max(Date.now(), last + 1, after + 1));
  const at = (id: string) => levels.findIndex((l) => l.id === id);
  const put = (l: MyHiveLevel) => {
    const i = at(l.id);
    if (i >= 0) levels[i] = l; else levels.push(l);
  };
  /** Takes in levels from elsewhere: per level the newer edit wins, and a published one always (it cannot change). Whether anything changed. */
  const merge = (other: unknown[]): boolean => {
    let any = false;
    for (const x of other) {
      if (!isLevel(x)) continue;
      const o = normal(x);
      let l = levels[at(o.id)];
      if (l && o.copied && !l.copied) { l = { ...l, copied: true }; put(l); any = true; }
      if (l?.copied) o.copied = true;
      if (l && !o.publishedAt && (l.publishedAt || l.updatedAt >= o.updatedAt)) continue;
      // the server knows no check yet (it says "unknown"): keep the one found here for the same comb
      if (l && !o.check && l.check && layoutKey(l) === layoutKey(o)) o.check = l.check;
      if (l && JSON.stringify(l) === JSON.stringify(o)) continue;
      put(o);
      last = Math.max(last, o.updatedAt);
      any = true;
    }
    return any;
  };
  // another tab's levels: the same merge, deletion markers included
  const shelf = openShelf(KEY, (stored) => {
    const any = Array.isArray(stored) && merge(stored);
    if (any) setVersion((v) => v + 1);
    return any;
  }, storage);
  levels = parse(shelf.read());
  /** The level to change, as the last tab left it. */
  const current = (id: string): MyHiveLevel | undefined => { shelf.catchUp(); return levels[at(id)]; };

  const mine = {
    /** The levels, last changed first (deleted ones left out). */
    list: (): MyHiveLevel[] => { version(); return levels.filter((l) => !l.deleted).sort((a, b) => b.updatedAt - a.updatedAt); },
    find: (id: string): MyHiveLevel | null => { version(); return levels.find((l) => l.id === id && !l.deleted) ?? null; },
    /** Ids of every level the player has, deleted ones included (they are not someone else's). */
    owns: (id: string) => { version(); return levels.some((l) => l.id === id); },
    create(name: string, layout: Layout, check?: HiveCheck, copied = false): MyHiveLevel {
      const l: MyHiveLevel = { id: uuid(), name, ...copyLayout(layout), updatedAt: clock(), ...(check ? { check } : {}), ...(copied ? { copied: true } : {}) };
      levels.push(l);
      changed();
      return l;
    },
    /** Changes the level. A new comb drops the check. Refused for published levels. */
    update(id: string, name: string, layout: Layout): boolean {
      const l = current(id);
      if (!l || l.deleted || l.publishedAt) return false;
      const next: MyHiveLevel = { ...l, name, ...copyLayout(layout), updatedAt: clock(l.updatedAt) };
      if (!layout.patches) delete next.patches;
      if (!layout.tiling) delete next.tiling;
      if (!layout.blocks) delete next.blocks;
      if (layoutKey(l) !== layoutKey(layout)) delete next.check;
      if (JSON.stringify({ ...l, updatedAt: 0 }) === JSON.stringify({ ...next, updatedAt: 0 })) return true;
      put(next);
      changed();
      return true;
    },
    /** Stores what the check found, if the level is still the one checked. */
    setCheck(id: string, layout: Layout, check: HiveCheck) {
      const l = current(id);
      if (!l || l.deleted || l.publishedAt || layoutKey(l) !== layoutKey(layout) || JSON.stringify(l.check) === JSON.stringify(check)) return;
      if (check.status === 'unknown') { // too slow here is nothing to tell the other devices, nor better than what is known
        if (l.check?.status !== 'ok') { put({ ...l, check }); write(); }
        return;
      }
      put({ ...l, check, updatedAt: l.updatedAt + 1 }); // newer than the edit it checked, older than any other device's next one
      changed();
    },
    remove(id: string): boolean {
      const l = current(id);
      if (!l || l.publishedAt) return false;
      put({ ...l, deleted: true, updatedAt: clock(l.updatedAt) });
      changed();
      return true;
    },
    /** Shares the level with everyone, for good. Needs a solution without a guess, the network and an account. */
    async publish(id: string, author: string): Promise<PublishResult> {
      const l = current(id);
      if (!l || l.deleted || l.check?.status !== 'ok') return 'refused';
      if (l.publishedAt) return 'ok';
      if (!signedIn()) return 'signin';
      let res: Response;
      try {
        res = await fetcher()(`${API}/publish`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...l, author }) });
      } catch {
        return 'offline';
      }
      if (res.status === 401) { signedOutElsewhere(); void refreshAccount(); return 'signin'; }
      if (res.status === 400 || res.status === 409) return 'refused';
      if (!res.ok) return 'error';
      let body: unknown;
      try { body = await res.json(); } catch { return 'error'; }
      if (!isLevel(body) || !body.publishedAt) return 'error';
      put({ ...normal(body), ...(l.copied ? { copied: true } : {}) });
      write();
      return 'ok';
    },
    /** Everything, deletion markers included, for syncing. */
    snapshot: (): MyHiveLevel[] => levels.map((l) => ({ ...l, ...copyLayout(l) })),
    /**
     * Takes in the account's levels: per level the newer edit wins, and a published one always (it cannot change).
     * Returns whether anything changed here.
     */
    absorb(other: unknown[]): boolean {
      const any = merge(other);
      if (any) write(); // not a change of this device's own: nothing to send back
      return any;
    },
    onChange(f: () => void) {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    /** Reads storage again (tests). */
    reload() { levels = parse(shelf.read()); setVersion((v) => v + 1); },
  };
  return mine;
}

export type Mine = ReturnType<typeof createMine>;
export const mine = createMine();

/** Syncs the levels with the account: sends all of this device's, takes in the merged result. */
export function createMineSync(store: Mine = mine) {
  let running: Promise<void> | null = null;
  let again = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  async function run() {
    do {
      again = false;
      if (!signedIn()) return;
      let res: Response;
      try {
        res = await fetch(`${API}/mine`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ levels: store.snapshot() }) });
      } catch {
        return;
      }
      if (res.status === 401) { signedOutElsewhere(); void refreshAccount(); return; }
      if (!res.ok) return;
      try {
        const body = await res.json();
        if (Array.isArray(body?.levels) && store.absorb(body.levels)) synced();
      } catch { return; }
    } while (again);
  }
  function now(): Promise<void> {
    clearTimeout(timer);
    if (running) { again = true; return running; }
    running = run().finally(() => { running = null; });
    return running;
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(() => void now(), DELAY); };
  return { now, soon };
}

export const mineSync = createMineSync();

/**
 * Syncs on sign-in, after changes, when the network returns and when the app comes to the front; and gives the
 * achievements the Workshop's lists.
 */
export function watchMine() {
  setWorkshop({ mine: () => mine.list(), owns: (id) => mine.owns(id), shared: () => sharedLevels() });
  createRoot(() => createEffect(on(signedIn, (on) => { if (on) void mineSync.now(); })));
  mine.onChange(mineSync.soon);
  window.addEventListener('online', () => void mineSync.now());
  document.addEventListener('visibilitychange', () => void mineSync.now());
}
