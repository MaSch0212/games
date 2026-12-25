// The Escape levels the player built in the editor, as Hive's (web/src/hive/state/mine.ts): kept on the device and,
// when signed in, synced with the account (/api/escape/levels/mine). Per level the newer edit wins, a deletion is kept as
// a marker so other devices learn of it, and a published level never changes again. Publishing needs the server (and
// an account); everything else works offline.
import { createEffect, createRoot, createSignal, on } from 'solid-js';
import { refreshAccount, signedIn, signedOutElsewhere } from '../../shared/account';
import { synced } from '../../shared/synced';
import { openShelf } from '../../shared/tabs';
import { uuid } from '../../shared/uuid';
import { LABELS } from '../core/classify.js';
import type { Layout } from '../core/types';
import type { EscapeLevel } from '../levels';
import { isLayout, isTier } from './server-level';

const KEY = 'games.escape.mine.v1';
const API = '/api/escape/levels';
const DELAY = 1500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** What the editor's check found (core/check.js), as kept with the level (and as the server takes it). */
export type EscapeCheck =
  | { status: 'ok'; par: number; tier: number; label: string; features: string[] }
  | { status: 'unsolvable' | 'unknown' | 'invalid' };

export type MyEscapeLevel = Layout & {
  id: string;
  name: string;
  check?: EscapeCheck;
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

const layoutKey = (l: Layout) => JSON.stringify([l.rows, l.blocks, l.kinds, l.exits]);
const copyLayout = (l: Layout): Layout => ({ rows: [...l.rows], blocks: [...l.blocks], kinds: [...l.kinds], exits: [...l.exits] });

function isLevel(x: unknown): x is MyEscapeLevel {
  const l = x as MyEscapeLevel;
  return isLayout(x) && typeof l.id === 'string' && UUID.test(l.id) && typeof l.name === 'string' && typeof l.updatedAt === 'number';
}

/** A level as stored or received, with a check that makes sense (or none). */
function normal(l: MyEscapeLevel): MyEscapeLevel {
  const c = l.check as unknown as (Partial<Extract<EscapeCheck, { status: 'ok' }>> & { status?: string }) | undefined;
  const out: MyEscapeLevel = { ...l };
  if (out.copied !== true) delete out.copied;
  if (!c || typeof c !== 'object' || !['ok', 'unsolvable', 'unknown', 'invalid'].includes(c.status!)) delete out.check;
  else if (c.status === 'ok') {
    if (!(isTier(c.tier) && Number.isInteger(c.par) && c.par! >= 1)) delete out.check;
    else out.check = { status: 'ok', par: c.par!, tier: c.tier, label: LABELS[c.tier - 1], features: Array.isArray(c.features) ? c.features : [] };
  } else out.check = { status: c.status as unknown as 'unsolvable' | 'unknown' | 'invalid' };
  return out;
}

/** The level as the game plays it, or null while it has no known solution. */
export function playable(l: Pick<MyEscapeLevel, 'id' | 'name' | 'check'> & Layout): (EscapeLevel & { name: string }) | null {
  const c = l.check;
  if (!c || c.status !== 'ok') return null;
  return { id: l.id, ...copyLayout(l), par: c.par, tier: c.tier, label: c.label, features: c.features, name: l.name };
}

export function createMine(storage?: Storage, fetcher: () => typeof fetch = () => fetch) {
  const parse = (stored: unknown): MyEscapeLevel[] => (Array.isArray(stored) ? stored.filter(isLevel).map(normal) : []);
  let levels: MyEscapeLevel[] = [];
  const [version, setVersion] = createSignal(0);
  const listeners = new Set<() => void>();
  const write = () => { shelf.catchUp(); shelf.write(levels); setVersion((v) => v + 1); };
  const changed = () => { write(); listeners.forEach((f) => f()); };
  // never two changes in the same millisecond: the server keeps the newer one
  let last = 0;
  const clock = () => (last = Math.max(Date.now(), last + 1));
  const at = (id: string) => levels.findIndex((l) => l.id === id);
  const put = (l: MyEscapeLevel) => {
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
  const current = (id: string): MyEscapeLevel | undefined => { shelf.catchUp(); return levels[at(id)]; };

  const mine = {
    /** The levels, last changed first (deleted ones left out). */
    list: (): MyEscapeLevel[] => { version(); return levels.filter((l) => !l.deleted).sort((a, b) => b.updatedAt - a.updatedAt); },
    find: (id: string): MyEscapeLevel | null => { version(); return levels.find((l) => l.id === id && !l.deleted) ?? null; },
    /** Ids of every level the player has, deleted ones included (they are not someone else's). */
    owns: (id: string) => { version(); return levels.some((l) => l.id === id); },
    create(name: string, layout: Layout, check?: EscapeCheck, copied = false): MyEscapeLevel {
      const l: MyEscapeLevel = { id: uuid(), name, ...copyLayout(layout), updatedAt: clock(), ...(check ? { check } : {}), ...(copied ? { copied: true } : {}) };
      levels.push(l);
      changed();
      return l;
    },
    /** Changes the level. A new layout drops the check. Refused for published levels. */
    update(id: string, name: string, layout: Layout): boolean {
      const l = current(id);
      if (!l || l.deleted || l.publishedAt) return false;
      const next: MyEscapeLevel = { ...l, name, ...copyLayout(layout), updatedAt: clock() };
      if (layoutKey(l) !== layoutKey(layout)) delete next.check;
      if (JSON.stringify({ ...l, updatedAt: 0 }) === JSON.stringify({ ...next, updatedAt: 0 })) return true;
      put(next);
      changed();
      return true;
    },
    /** Stores what the check found, if the level is still the one checked. */
    setCheck(id: string, layout: Layout, check: EscapeCheck) {
      const l = current(id);
      if (!l || l.deleted || l.publishedAt || layoutKey(l) !== layoutKey(layout) || JSON.stringify(l.check) === JSON.stringify(check)) return;
      put({ ...l, check, updatedAt: clock() });
      changed();
    },
    remove(id: string): boolean {
      const l = current(id);
      if (!l || l.publishedAt) return false;
      put({ ...l, deleted: true, updatedAt: clock() });
      changed();
      return true;
    },
    /** Shares the level with everyone, for good. Needs a solution, the network and an account. */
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
    snapshot: (): MyEscapeLevel[] => levels.map((l) => ({ ...l, ...copyLayout(l) })),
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

/** Syncs on sign-in, after changes, when the network returns and when the app comes to the front. */
export function watchMine() {
  createRoot(() => createEffect(on(signedIn, (on) => { if (on) void mineSync.now(); })));
  mine.onChange(mineSync.soon);
  window.addEventListener('online', () => void mineSync.now());
  document.addEventListener('visibilitychange', () => void mineSync.now());
}
