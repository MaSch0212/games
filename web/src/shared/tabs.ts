// One store of the app in localStorage, with several tabs open on it. Every tab keeps the data in memory and writes all
// of it, so without care the one that writes last takes away what the others did. A store therefore takes in what
// another tab wrote: when the browser tells of it, and (not told yet) before a change of its own.
// Taking in never writes, so tabs do not answer each other.
import { batch } from 'solid-js';
import { synced } from './synced';

/**
 * `takeIn` merges what another tab stored into the data in memory; it returns true when progress came with it (what that
 * reaches was celebrated in the other tab, see synced.ts).
 */
export function openShelf(key: string, takeIn: (stored: unknown) => boolean | void, storage?: Storage) {
  /** What is stored as far as this tab knows: read, taken in or written by it. */
  let known: string | null = null;
  const text = () => { try { return (storage ?? localStorage).getItem(key); } catch { return null; } };
  const parse = (s: string | null): unknown => { try { return s == null ? null : JSON.parse(s); } catch { return null; } };
  const shelf = {
    /** What is stored, parsed; null: nothing, or nothing that can be read. */
    read: (): unknown => parse(known = text()),
    /** Takes in what another tab wrote since. Call it before a change that builds on the data. */
    catchUp(): boolean {
      const now = text();
      if (now === known) return false; // also after a write that failed: nothing older comes back
      known = now;
      const stored = parse(now);
      return stored != null && batch(() => takeIn(stored)) === true;
    },
    write(data: unknown) {
      const s = JSON.stringify(data);
      try { (storage ?? localStorage).setItem(key, s); known = s; } catch { /* storage full or unavailable */ }
    },
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key === key && e.storageArea === (storage ?? localStorage) && shelf.catchUp()) synced();
    });
  }
  return shelf;
}

/** Levels made on this device (Endless) by both tabs, in the order of their numbers, at most the newest `most`. */
export function joinLevels<T extends { id: string; n?: number }>(own: T[], stored: T[], most: number): { levels: T[]; more: boolean } {
  const ids = new Set(own.map((l) => l.id)), fresh = stored.filter((l) => !ids.has(l.id));
  return { levels: fresh.length ? [...own, ...fresh].sort((a, b) => (a.n ?? 0) - (b.n ?? 0)).slice(-most) : own, more: fresh.length > 0 };
}
