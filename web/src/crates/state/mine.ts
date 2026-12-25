// The levels the player built in the editor, kept on the device and, when signed in, synced with the account: per
// level the newer edit wins, a deletion is kept as a marker so other devices learn of it, and a published level never
// changes again. Publishing needs the server (and an account); everything else works offline.
import { createEffect, createRoot, createSignal, on } from 'solid-js';
import { refreshAccount, signedIn, signedOutElsewhere } from '../../shared/account';
import { synced } from '../../shared/synced';
import { openShelf } from '../../shared/tabs';
import { uuid } from '../../shared/uuid';
import { parseLevel } from '../core/engine.js';
import type { Check, LevelDef, MyLevel } from './types';

const KEY = 'games.crates.mine.v1';
const DELAY = 1500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export type PublishResult = 'ok' | 'offline' | 'signin' | 'refused' | 'error';

const same = (a: string[], b: string[]) => a.length === b.length && a.every((r, i) => r === b[i]);

function isLevel(x: unknown): x is MyLevel {
  const l = x as MyLevel;
  return !!l && typeof l.id === 'string' && UUID.test(l.id) && typeof l.name === 'string' && Array.isArray(l.rows) &&
    l.rows.length > 0 && l.rows.every((r) => typeof r === 'string') && typeof l.updatedAt === 'number';
}

/** A level as stored or received, with a check that makes sense (or none). */
function normal(l: MyLevel): MyLevel {
  const c = l.check as Partial<Extract<Check, { status: 'ok' }>> | undefined;
  const out = { ...l };
  if (out.copied !== true) delete out.copied;
  if (!c || typeof c !== 'object' || !['ok', 'unsolvable', 'unknown', 'invalid'].includes(c.status!)) delete out.check;
  else if (c.status === 'ok') {
    if (!(Number.isInteger(c.par) && c.par! >= 1 && Number.isInteger(c.tier) && typeof c.label === 'string')) delete out.check;
    else out.check = { status: 'ok', par: c.par!, score: c.score ?? 0, tier: c.tier!, label: c.label!, mech: Array.isArray(c.mech) ? c.mech : [] };
  }
  return out;
}

/** The level as the game plays it, or null while it has no solution. */
export function playable(l: MyLevel): LevelDef | null {
  const c = l.check;
  if (!c || c.status !== 'ok') return null;
  return { id: l.id, rows: l.rows, par: c.par, score: c.score, tier: c.tier, label: c.label, mech: c.mech, name: l.name };
}

/**
 * How the author can play an own level: as a real level (it has a solution), to experiment (no solution is known:
 * it has none, it was too big to check or it is not checked yet), or not at all (it is not complete).
 */
export function ownPlay(l: MyLevel): { def: LevelDef; experiment?: 'unsolvable' | 'unknown' } | null {
  const def = playable(l);
  if (def) return { def };
  if (l.check?.status === 'invalid') return null;
  const L = parseLevel(l.rows);
  if (L.errors.length) return null;
  return {
    def: { id: l.id, rows: l.rows, par: 0, score: 0, tier: 0, label: '', mech: L.mech, name: l.name },
    experiment: l.check?.status === 'unsolvable' ? 'unsolvable' : 'unknown',
  };
}

export function createMine(storage?: Storage, fetcher: () => typeof fetch = () => fetch) {
  const parse = (stored: unknown): MyLevel[] => (Array.isArray(stored) ? stored.filter(isLevel).map(normal) : []);
  let levels: MyLevel[] = [];
  const [version, setVersion] = createSignal(0);
  const listeners = new Set<() => void>();
  const write = () => { shelf.catchUp(); shelf.write(levels); setVersion((v) => v + 1); };
  /** A change made on this device: written, and sent to the account soon. */
  const changed = () => { write(); listeners.forEach((f) => f()); };
  // never two changes in the same millisecond: the server keeps the newer one
  let last = 0;
  /** The time of a change; `after`: that of what it changes, which another device's faster clock may have set. */
  const clock = (after = 0) => (last = Math.max(Date.now(), last + 1, after + 1));
  const at = (id: string) => levels.findIndex((l) => l.id === id);
  const put = (l: MyLevel) => {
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
      // the copied mark is never taken away, whichever side is newer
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
  const current = (id: string): MyLevel | undefined => { shelf.catchUp(); return levels[at(id)]; };

  const mine = {
    /** The levels, last changed first (deleted ones left out). */
    list: (): MyLevel[] => { version(); return levels.filter((l) => !l.deleted).sort((a, b) => b.updatedAt - a.updatedAt); },
    find: (id: string): MyLevel | null => { version(); return levels.find((l) => l.id === id && !l.deleted) ?? null; },
    /** Ids of every level the player has, deleted ones included (they are not someone else's). */
    owns: (id: string) => { version(); return levels.some((l) => l.id === id); },
    /** copied: made from another level (see MyLevel.copied). */
    create(name: string, rows: string[], check?: Check, copied = false): MyLevel {
      const l: MyLevel = { id: uuid(), name, rows: [...rows], updatedAt: clock(), ...(check ? { check } : {}), ...(copied ? { copied: true } : {}) };
      levels.push(l);
      changed();
      return l;
    },
    /** Changes name and layout. A new layout drops the check. Refused for published levels. */
    update(id: string, name: string, rows: string[]): boolean {
      const l = current(id);
      if (!l || l.deleted || l.publishedAt) return false;
      const next: MyLevel = { ...l, name, rows: [...rows], updatedAt: clock(l.updatedAt) };
      if (!same(l.rows, rows)) delete next.check;
      else if (l.name === name) return true;
      put(next);
      changed();
      return true;
    },
    /** Stores what the solver found, if the level still has that layout. */
    setCheck(id: string, rows: string[], check: Check) {
      const l = current(id);
      if (!l || l.deleted || l.publishedAt || !same(l.rows, rows) || JSON.stringify(l.check) === JSON.stringify(check)) return;
      if (check.status === 'unknown') { // too slow here is nothing to tell the other devices, nor better than what is known
        if (l.check?.status !== 'ok') { put({ ...l, check }); write(); }
        return;
      }
      put({ ...l, check, updatedAt: l.updatedAt + 1 }); // newer than the edit it checked, older than any other device's next one
      changed();
    },
    /** Marks a level as made from another one, for good (see MyLevel.copied). */
    markCopied(id: string) {
      const l = current(id);
      if (!l || l.copied) return;
      put({ ...l, copied: true, updatedAt: clock(l.updatedAt) });
      changed();
    },
    remove(id: string): boolean {
      const l = current(id);
      if (!l || l.publishedAt) return false;
      put({ ...l, deleted: true, updatedAt: clock(l.updatedAt) });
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
        res = await fetcher()('/api/levels/publish', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...l, author }) });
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
    snapshot: (): MyLevel[] => levels.map((l) => ({ ...l, rows: [...l.rows] })),
    /**
     * Takes in the account's levels: per level the newer edit wins, and a published one always (it cannot change).
     * Returns whether anything changed here.
     */
    absorb(other: unknown[]): boolean {
      const any = merge(other);
      if (any) write(); // not a change of this device's own: nothing to send back
      return any;
    },
    /** Calls f after every change made on this device. */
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
        res = await fetch('/api/levels/mine', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ levels: store.snapshot() }) });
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
