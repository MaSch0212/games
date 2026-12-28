// Achievements over all games. Each game registers its own (a Source: the definitions, its counters and how far the
// player is with each); this module checks them, keeps what was earned, queues the unlocks for the toast, and holds the
// counters the games raise while playing.
//
// - A tier, once earned, is never taken away: the goals are fixed numbers, never "all levels", so a new level never
//   makes an earned achievement harder.
// - Counters are kept per device: a device only raises its own, and the server keeps the larger value per device. The
//   app adds the devices up (kind 'sum') or takes the largest value (kind 'max').
// - Testing mode (?test) keeps a store of its own, never synced: unlocks and their animation can be tried without
//   touching what the player earned. It starts empty, and then counts only the progress made since (the games' own
//   progress, like solved levels, is shared with the real store); or, by hand, as a copy of the real one.
import { createSignal } from 'solid-js';
import { testing } from '../crates/state/testing';
import { openShelf } from '../shared/tabs';
import { uuid } from '../shared/uuid';

export type Medal = 'bronze' | 'silver' | 'gold';
export type Tier = { medal: Medal; goal: number };

export type Def = {
  /** '<game>.<name>'; the server counts players by it. Never change it once shipped. */
  id: string;
  /** The game it belongs to, or 'global' for the ones over all games. */
  game: string;
  /** A section of the game's list (see Source.groups). */
  group: string;
  icon: string;
  /** In order, goals rising. Earning a tier earns the ones before it. */
  tiers: Tier[];
  /** Shown as a secret until its first tier is earned. */
  hidden?: boolean;
  title: () => string;
  /** What to do for the given goal. */
  text: (goal: number) => string;
};

export type Counter = { name: string; kind: 'sum' | 'max' };

/** What a game's values are worked out from, besides its own state. */
export type Context = {
  /** A counter over all the player's devices. */
  counter: (name: string) => number;
  /** Raises this device's counter to at least value (for facts only this device knows, like its endless levels). */
  raise: (name: string, value: number) => void;
  community: Community;
};

export type Source = {
  game: string;
  defs: Def[];
  counters: Counter[];
  /** The sections of the game's list, in order: id, title, and a shorter one for the button that leads there. */
  groups: { id: string; title: () => string; short?: () => string }[];
  /** Resolves when the game's data is there (e.g. the level catalog); checks wait for it. */
  ready: () => Promise<unknown>;
  /** How far the player is with each achievement, by id. */
  values: (ctx: Context) => Record<string, number>;
};

/** What other players did with the player's shared levels (the server counts it): Crates', and the solvers of the others'. */
export type Community = { solvers: number; liked: number; bubblesSolvers: number; hiveSolvers?: number; jewelsSolvers?: number; escapeSolvers?: number; marblesSolvers?: number };
/**
 * Something else told in the same toast: earned (a new outfit, say), a medal with its icon, the texts and a link. With a
 * `tone` nothing is earned, it says how something went (signing in from a level): a plain icon in that colour, no fanfare.
 */
export type Notice = { tone?: 'ok' | 'bad' | 'quiet'; icon: string; kicker?: string; title: string; text: string; href: string };
export type Unlock = { def: Def; tier: number } | { welcome: number } | { notice: Notice };

type Data = {
  device: string;
  /** Per achievement the times (ms) its tiers were earned. */
  earned: Record<string, number[]>;
  /** This device's counters. */
  counters: Record<string, number>;
  /** The other devices' counters, as the server last told them. */
  others: Record<string, Record<string, number>>;
  community: Community;
  /** Values that only make sense on this device (a streak in progress); never synced. */
  local: Record<string, number>;
  /** The first check ran: what was earned before achievements existed is given at once, without a toast for each. */
  started?: boolean;
  /** Progress from other devices came in: the next check gives what it reaches without a banner (`settle`). */
  quiet?: boolean;
  /**
   * Testing mode started empty: every value as it was then, taken off what the games report, so only what was done
   * since counts. null: taken at the next check.
   */
  base?: Record<string, number> | null;
};

const REAL = 'games.achievements.v1';
const TEST = 'games.achievements.test.v1';

function empty(): Data {
  return { device: uuid(), earned: {}, counters: {}, others: {}, community: { solvers: 0, liked: 0, bubblesSolvers: 0 }, local: {} };
}

const obj = <T,>(x: unknown, fallback: T): T => (x && typeof x === 'object' && !Array.isArray(x) ? (x as T) : fallback);

function parse(s: any): Data | null {
  if (s && typeof s === 'object' && typeof s.device === 'string') {
    return {
      device: s.device, earned: obj(s.earned, {}), counters: obj(s.counters, {}), others: obj(s.others, {}),
      community: { solvers: s.community?.solvers | 0, liked: s.community?.liked | 0, bubblesSolvers: s.community?.bubblesSolvers | 0, hiveSolvers: s.community?.hiveSolvers | 0, jewelsSolvers: s.community?.jewelsSolvers | 0, escapeSolvers: s.community?.escapeSolvers | 0, marblesSolvers: s.community?.marblesSolvers | 0 }, local: obj(s.local, {}), started: s.started === true, quiet: s.quiet === true,
      base: s.base === null ? null : s.base === undefined ? undefined : obj(s.base, {}),
    };
  }
  return null;
}
function readTest(): Data | null {
  try { return parse(JSON.parse(localStorage.getItem(TEST)!)); } catch { return null; }
}

const copy = (d: Data): Data => JSON.parse(JSON.stringify(d));
/** A test store with nothing earned, counting from the next check on. */
const blank = (): Data => ({ ...empty(), started: true, base: null });

export function createAchievements(isTesting: () => boolean = testing) {
  type Global = { defs: Def[]; values: (all: Def[], earned: (id: string) => number, devices: number) => Record<string, number> };
  // signals, so a page shown before the games registered theirs follows
  const [sourceList, setSources] = createSignal<Source[]>([]);
  const [globalList, setGlobals] = createSignal<Global[]>([]);
  let real: Data;
  let test: Data | null = null;
  const [version, setVersion] = createSignal(0);
  const [values, setValues] = createSignal<Record<string, number>>({});
  const [queue, setQueue] = createSignal<Unlock[]>([]);
  const listeners = new Set<() => void>();
  /** Raises a counter of this device to at least value. Whether it was lower. */
  const raiseTo = (d: Data, name: string, value: number) => {
    if (!(value > (d.counters[name] ?? 0))) return false;
    d.counters[name] = value;
    return true;
  };
  /** Tiers earned elsewhere, each with the earliest time. */
  const mergeEarned = (earned: Record<string, unknown>) => {
    for (const [id, times] of Object.entries(earned)) {
      if (!Array.isArray(times)) continue;
      const mine = real.earned[id] ?? [];
      const merged = times.slice(0, 3).map((t, i) => (typeof t === 'number' ? Math.min(t, mine[i] ?? t) : mine[i] ?? Date.now()));
      real.earned[id] = merged.length >= mine.length ? merged : [...merged, ...mine.slice(merged.length)];
    }
  };
  // Another tab on this device: the same counters, so the larger value holds, and a change starts with catchUp to add to
  // it. What it earned it has shown. The rest is as it was written last. (Testing mode's store is each tab's own.)
  const shelf = openShelf(REAL, (stored) => {
    const s = parse(stored);
    if (!s) return;
    mergeEarned(s.earned);
    for (const [name, v] of Object.entries(s.counters)) raiseTo(real, name, v);
    Object.assign(real, { device: s.device, others: s.others, community: s.community, local: s.local, started: real.started || s.started });
    setVersion((v) => v + 1);
  });
  real = parse(shelf.read()) ?? empty();

  const data = (): Data => {
    if (!isTesting()) return real;
    test ??= readTest() ?? blank();
    return test;
  };
  const write = () => {
    if (!isTesting()) shelf.write(real);
    else try { localStorage.setItem(TEST, JSON.stringify(test)); } catch { /* storage full or unavailable */ }
    setVersion((v) => v + 1);
  };
  /** A change of this device's own: written, and synced soon (never in testing mode). */
  const changed = () => {
    write();
    if (!isTesting()) listeners.forEach((f) => f());
  };

  const kinds = () => new Map(sourceList().flatMap((s) => s.counters.map((c) => [c.name, c.kind] as const)));
  function counter(name: string): number {
    const d = data();
    const kind = kinds().get(name) ?? 'sum';
    let v = d.counters[name] ?? 0;
    for (const [device, cs] of Object.entries(d.others)) {
      if (device === d.device) continue;
      const o = cs?.[name] ?? 0;
      v = kind === 'max' ? Math.max(v, o) : v + o;
    }
    return v;
  }
  const devices = () => {
    const d = data();
    return 1 + Object.keys(d.others).filter((k) => k !== d.device).length;
  };

  const all = (): Def[] => [...sourceList().flatMap((s) => s.defs), ...globalList().flatMap((g) => g.defs)];
  const earnedCount = (id: string) => data().earned[id]?.length ?? 0;
  /** How many of the tiers the value reaches, in order. */
  const reached = (def: Def, value: number) => {
    let n = 0;
    while (n < def.tiers.length && value >= def.tiers[n].goal) n++;
    return n;
  };

  let pending: Promise<void> | null = null;
  let again = false;

  async function evaluate() {
    const sources = sourceList(), globals = globalList();
    // without a game's data (no level catalog yet) its values would be too low; the next check tries again
    const ready = await Promise.all(sources.map((s) => s.ready().then(() => true, () => false)));
    if (!ready.every(Boolean)) return;
    shelf.catchUp();
    const d = data();
    const quiet = d.quiet === true;
    let dirty = false;
    const ctx: Context = {
      counter,
      raise(name, value) {
        if (raiseTo(d, name, value)) dirty = true;
      },
      community: d.community,
    };
    const vals: Record<string, number> = {};
    for (const s of sources) Object.assign(vals, s.values(ctx));
    if (d.base === null && sources.length) {
      d.base = { ...vals };
      dirty = true;
    }
    if (d.base) for (const id in vals) vals[id] = Math.max(0, vals[id] - (d.base[id] ?? 0));
    const fresh: Unlock[] = [];
    const now = Date.now();
    const grant = (defs: Def[]) => {
      for (const def of defs) {
        const n = reached(def, vals[def.id] ?? 0);
        const had = earnedCount(def.id);
        if (n <= had) continue;
        d.earned[def.id] = [...(d.earned[def.id] ?? []), ...Array(n - had).fill(now)];
        dirty = true;
        fresh.push({ def, tier: n - 1 });
      }
    };
    grant(sources.flatMap((s) => s.defs));
    // the ones over all games count what the games earned, so they come last
    for (const g of globals) Object.assign(vals, g.values(sources.flatMap((s) => s.defs), earnedCount, devices()));
    grant(globals.flatMap((g) => g.defs));
    setValues(vals);
    if (!d.started) {
      d.started = true;
      dirty = true;
      if (fresh.length && !quiet) setQueue((q) => [...q, { welcome: fresh.length }]);
    } else if (fresh.length && !quiet) setQueue((q) => [...q, ...fresh]);
    d.quiet = undefined;
    if (dirty) changed();
    else if (quiet) write();
  }

  /** Checks every achievement soon (several calls in a row make one check). */
  function check(): Promise<void> {
    if (pending) {
      again = true;
      return pending;
    }
    pending = (async () => {
      await Promise.resolve();
      do {
        again = false;
        await evaluate();
      } while (again);
    })().finally(() => { pending = null; });
    return pending;
  }

  return {
    version,
    register(s: Source) {
      setSources((l) => [...l, s]);
      void check();
    },
    registerGlobal(g: Global) {
      setGlobals((l) => [...l, g]);
    },
    sources: sourceList,
    defs: all,
    find: (id: string) => all().find((d) => d.id === id),
    check,
    /** How many tiers are earned (0: none). */
    earned: (id: string) => { version(); return earnedCount(id); },
    /** When each earned tier was earned (ms). */
    earnedAt: (id: string): number[] => { version(); return [...(data().earned[id] ?? [])]; },
    /** How far the player is, as of the last check. */
    value: (id: string) => values()[id] ?? 0,
    counter,
    /** Adds to this device's counter. */
    bump(name: string, by = 1) {
      if (!(by > 0)) return;
      shelf.catchUp();
      const d = data();
      d.counters[name] = (d.counters[name] ?? 0) + by;
      changed();
      void check();
    },
    /** Raises this device's counter to at least value. */
    raise(name: string, value: number) {
      shelf.catchUp();
      if (!raiseTo(data(), name, value)) return;
      changed();
      void check();
    },
    /** A value kept on this device only (a streak in progress). */
    local: (name: string) => data().local[name] ?? 0,
    setLocal(name: string, value: number) {
      shelf.catchUp();
      data().local[name] = value;
      write();
    },
    /** The unlocks waiting to be shown, oldest first. */
    queue,
    /** The toast showed the first one. */
    shift() { setQueue((q) => q.slice(1)); },
    /** Queues an unlock for the toast: a notice of something earned elsewhere, or an unlock tested by hand. */
    push(u: Unlock) { setQueue((q) => [...q, u]); },
    /** What a sync sends: this device's counters and everything earned. Testing mode never syncs. */
    snapshot() {
      return { device: real.device, counters: { ...real.counters }, earned: JSON.parse(JSON.stringify(real.earned)) as Record<string, number[]> };
    },
    /**
     * Takes in the account's state: tiers earned elsewhere (kept without a toast, with the earliest time), the other
     * devices' counters and what other players did with the player's shared levels. Then checks again.
     */
    absorb(state: { earned?: unknown; devices?: unknown; community?: Partial<Community> }) {
      shelf.catchUp();
      mergeEarned(obj<Record<string, unknown>>(state.earned, {}));
      const others: Data['others'] = {};
      for (const [device, cs] of Object.entries(obj<Record<string, unknown>>(state.devices, {}))) {
        if (device === real.device) {
          // what the server holds for this device (e.g. from before a reinstall that kept the id) is never less
          for (const [name, v] of Object.entries(obj<Record<string, number>>(cs, {}))) {
            if (typeof v === 'number') raiseTo(real, name, v);
          }
          continue;
        }
        others[device] = obj(cs, {});
      }
      real.others = others;
      real.community = { solvers: state.community?.solvers ?? 0, liked: state.community?.liked ?? 0, bubblesSolvers: state.community?.bubblesSolvers ?? 0, hiveSolvers: state.community?.hiveSolvers ?? 0, jewelsSolvers: state.community?.jewelsSolvers ?? 0, escapeSolvers: state.community?.escapeSolvers ?? 0, marblesSolvers: state.community?.marblesSolvers ?? 0 };
      shelf.write(real);
      setVersion((v) => v + 1);
      void check();
    },
    /**
     * Progress from other devices just came in (shared/synced.ts): what it reaches was earned there, so it is given
     * without a banner. Kept with the store, as the check may have to wait for a game's data, or the next start.
     */
    settle() {
      shelf.catchUp();
      for (const d of new Set([real, data()])) d.quiet = true;
      shelf.write(real);
      write();
      void check();
    },
    /** Calls f after every change made on this device (not in testing mode). */
    onChange(f: () => void) {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    /** Testing mode: starts its store over as a copy of the real one, or empty (counting only what is done from now on). */
    resetTest(empty = false) {
      if (!isTesting()) return;
      test = empty ? blank() : { ...copy(real), device: uuid() };
      write();
      void check();
    },
    /** Reads the stores again (after a test cleared the storage). */
    reload() {
      real = parse(shelf.read()) ?? empty();
      test = null;
      setValues({});
      setQueue([]);
      setVersion((v) => v + 1);
    },
  };
}

export type Achievements = ReturnType<typeof createAchievements>;
export const achievements = createAchievements();

/** Whether it only says that there is something to find: a hidden one without a medal yet (testing mode shows them all). */
export const isSecret = (d: Def, store: Achievements = achievements) => !!d.hidden && store.earned(d.id) === 0 && !testing();

/** The n achievements closest to their next medal, the closest first: only those begun, and no secret ones. */
export function almostThere(defs: Def[], n: number, store: Achievements = achievements): Def[] {
  return defs
    .map((d) => ({ d, share: store.value(d.id) / (d.tiers[store.earned(d.id)]?.goal ?? NaN) }))
    .filter(({ d, share }) => share > 0 && share < 1 && !(d.hidden && store.earned(d.id) === 0))
    .sort((a, b) => b.share - a.share).slice(0, n).map(({ d }) => d);
}
