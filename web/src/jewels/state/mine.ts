// The Jewels levels the player built in the editor, as Bubbles' (web/src/bubbles/state/mine.ts): kept on the device and,
// when signed in, synced with the account (/api/jewels/levels/mine). Per level the newer edit wins, a deletion is kept as
// a marker so other devices learn of it, and a published level never changes again. Publishing needs the server (and
// an account); everything else works offline.
import { createEffect, createRoot, createSignal, on } from 'solid-js';
import { refreshAccount, signedIn, signedOutElsewhere } from '../../shared/account';
import { synced } from '../../shared/synced';
import { openShelf } from '../../shared/tabs';
import { uuid } from '../../shared/uuid';
import { TIERS } from '../core/generator.js';
import type { Goals, JewelLevel, Move } from '../levels';

const KEY = 'games.jewels.mine.v1';
const API = '/api/jewels/levels';
const DELAY = 1500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** What the editor changes of a level. */
export type Layout = { rows: string[]; frost?: string[]; colors: number; seed: number; turn?: boolean; goals: Goals };

/** What the editor's check found (core/check.js), as kept with the level (and as the server takes it). */
export type JewelCheck =
  | { status: 'ok'; moves: number; craft: number; stars: number[]; tier: number; label: string; features: string[]; solution: Move[] }
  | { status: 'unsolvable' | 'unknown' | 'invalid' };

export type MyJewelLevel = Layout & {
  id: string;
  name: string;
  check?: JewelCheck;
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

/** A layout of its own, without what says nothing (no frost, no turning, a goal of nothing), its goals in one order. */
export function copyLayout({ rows, frost, colors, seed, turn, goals: g }: Layout): Layout {
  const collect = Object.entries(g.collect ?? {}).filter(([, n]) => n > 0).sort(([a], [b]) => (a < b ? -1 : 1));
  return {
    rows: [...rows], ...(frost?.some((r) => /[1-9]/.test(r)) ? { frost: [...frost] } : {}), colors, seed: seed >>> 0, ...(turn ? { turn } : {}),
    goals: { ...(g.points ? { points: g.points } : {}), ...(collect.length ? { collect: Object.fromEntries(collect) } : {}), ...(g.frost ? { frost: true } : {}), ...(g.keys ? { keys: true } : {}), ...(g.lanterns ? { lanterns: g.lanterns } : {}), ...(g.treasure ? { treasure: true } : {}), ...(g.stones ? { stones: true } : {}), ...(g.chains ? { chains: true } : {}), ...(g.clear ? { clear: true } : {}) },
  };
}
/** The same for two layouts that play alike. */
export const layoutKey = (l: Layout) => JSON.stringify(copyLayout(l));

const strings = (a: unknown) => Array.isArray(a) && a.length > 0 && a.every((r) => typeof r === 'string');
function isLevel(x: unknown): x is MyJewelLevel {
  const l = x as MyJewelLevel;
  return !!l && typeof l.id === 'string' && UUID.test(l.id) && typeof l.name === 'string' && strings(l.rows) && (l.frost == null || strings(l.frost)) &&
    Number.isInteger(l.colors) && Number.isInteger(l.seed) && !!l.goals && typeof l.goals === 'object' && typeof l.updatedAt === 'number';
}

/** A level as stored or received, with a check that makes sense (or none: "unknown" is the server's word for none). */
function normal(l: MyJewelLevel): MyJewelLevel {
  const { rows, frost, colors, seed, turn, goals, check, copied, ...rest } = l;
  const out: MyJewelLevel = { ...rest, ...copyLayout(l), ...(copied === true ? { copied } : {}) };
  const c: JewelCheck | undefined = check;
  if (c?.status === 'unsolvable' || c?.status === 'invalid') out.check = { status: c.status };
  else if (c?.status === 'ok' && [c.moves, c.tier].every((n) => Number.isInteger(n) && n >= 1) && Number.isInteger(c.craft ?? 0) && (c.craft ?? 0) >= 0 && c.tier <= TIERS.length && Array.isArray(c.stars) && c.stars.length === 3 && Array.isArray(c.solution)) {
    out.check = { status: 'ok', moves: c.moves, craft: c.craft ?? 0 /* nor 0 */, stars: [...c.stars], tier: c.tier, label: TIERS[c.tier - 1].label, features: c.features ?? [] /* the server leaves an empty list out */, solution: c.solution };
  }
  return out;
}

/** The level as the game plays it, or null while no way to win it is known. */
export function playable(l: Pick<MyJewelLevel, 'id' | 'name' | 'check'> & Layout): (JewelLevel & { name: string }) | null {
  if (l.check?.status !== 'ok') return null;
  const { status, ...found } = l.check;
  return { id: l.id, name: l.name, ...copyLayout(l), ...found };
}

export function createMine(storage?: Storage, fetcher: () => typeof fetch = () => fetch) {
  const parse = (stored: unknown): MyJewelLevel[] => (Array.isArray(stored) ? stored.filter(isLevel).map(normal) : []);
  let levels: MyJewelLevel[] = [];
  const [version, setVersion] = createSignal(0);
  const listeners = new Set<() => void>();
  const write = () => { shelf.catchUp(); shelf.write(levels); setVersion((v) => v + 1); };
  const changed = () => { write(); listeners.forEach((f) => f()); };
  // never two changes in the same millisecond: the server keeps the newer one
  let last = 0;
  /** The time of a change; `after`: that of what it changes, which another device's faster clock may have set. */
  const clock = (after = 0) => (last = Math.max(Date.now(), last + 1, after + 1));
  const at = (id: string) => levels.findIndex((l) => l.id === id);
  const put = (l: MyJewelLevel) => {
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
      // the server knows no check yet (it says "unknown"): keep the one found here for the same layout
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
  const current = (id: string): MyJewelLevel | undefined => { shelf.catchUp(); return levels[at(id)]; };

  const mine = {
    /** The levels, last changed first (deleted ones left out). */
    list: (): MyJewelLevel[] => { version(); return levels.filter((l) => !l.deleted).sort((a, b) => b.updatedAt - a.updatedAt); },
    find: (id: string): MyJewelLevel | null => { version(); return levels.find((l) => l.id === id && !l.deleted) ?? null; },
    /** Ids of every level the player has, deleted ones included (they are not someone else's). */
    owns: (id: string) => { version(); return levels.some((l) => l.id === id); },
    create(name: string, layout: Layout, check?: JewelCheck, copied = false): MyJewelLevel {
      const l: MyJewelLevel = { id: uuid(), name, ...copyLayout(layout), updatedAt: clock(), ...(check ? { check } : {}), ...(copied ? { copied: true } : {}) };
      levels.push(l);
      changed();
      return l;
    },
    /** Changes the level. A new layout drops the check. Refused for published levels. */
    update(id: string, name: string, layout: Layout): boolean {
      const l = current(id);
      if (!l || l.deleted || l.publishedAt) return false;
      const same = layoutKey(l) === layoutKey(layout);
      if (same && l.name === name) return true;
      const { frost, turn, check, ...rest } = l;
      const next: MyJewelLevel = { ...rest, name, ...copyLayout(layout), updatedAt: clock(l.updatedAt), ...(same && check ? { check } : {}) };
      put(next);
      changed();
      return true;
    },
    /** Stores what the check found, if the level is still the one checked. */
    setCheck(id: string, layout: Layout, check: JewelCheck) {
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
    /** Shares the level with everyone, for good. Needs a known way to win, the network and an account. */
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
    snapshot: (): MyJewelLevel[] => levels.map((l) => ({ ...l, ...copyLayout(l) })),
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
