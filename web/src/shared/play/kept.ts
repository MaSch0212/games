// The level in play, on this device: closing the app, changing the language or signing in does not lose it. A game keeps
// the steps made and plays them again, so nothing can disagree with its rules. The newest 20 per game; the last is the newest.
const MOST = 20;

export function kept(game: string) {
  const key = `games.${game}.play`;
  const read = (): [string, unknown][] => {
    try {
      const all: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      return Array.isArray(all) ? all.filter((e) => Array.isArray(e) && e.length === 2) : [];
    } catch { return []; }
  };
  const write = (all: [string, unknown][]) => { try { localStorage.setItem(key, JSON.stringify(all.slice(-MOST))); } catch { /* full or unavailable: not kept */ } };
  const without = (id: string) => read().filter(([k]) => k !== id);
  const clear = (id: string) => { const all = read(); if (all.some(([k]) => k === id)) write(all.filter(([k]) => k !== id)); };
  return {
    /** What `use` makes of the kept level; null when there is none, or `use` finds that it no longer fits (null, or an error): then it is forgotten. */
    load<T>(id: string, use: (data: unknown) => T | null): T | null {
      const found = read().find(([k]) => k === id);
      if (!found) return null;
      let made: T | null = null;
      try { made = use(found[1]); } catch { /* does not fit */ }
      if (made == null) clear(id);
      return made;
    },
    /** Whether the level was left in the middle. */
    has: (id: string) => read().some(([k]) => k === id),
    store(id: string, data: unknown) { write([...without(id), [id, data]]); },
    clear,
  };
}
