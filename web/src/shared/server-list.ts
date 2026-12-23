// A list of levels the server makes (daily challenges, holiday levels): the server's latest answer, kept on the device
// so the levels play offline too. Each game with levels has two of them (docs/game-frame.md).
import { createSignal } from 'solid-js';
import { noteServerTime } from './clock';

export type ListState = 'idle' | 'loading' | 'ok' | 'offline';

/** prepare: what the app adds to each level as it arrives (not kept on the device). */
export function createServerList<T>(url: string, key: string, valid: (x: unknown) => x is T, prepare: (x: T) => T = (x) => x) {
  const read = (): T[] => {
    try {
      const s = JSON.parse(localStorage.getItem(key)!);
      if (Array.isArray(s)) return s.filter(valid).map(prepare);
    } catch { /* ignore */ }
    return [];
  };
  const [list, setList] = createSignal<T[]>(read());
  const [state, setState] = createSignal<ListState>('idle');
  let loading: Promise<void> | null = null;

  /** Asks the server for the current list. */
  function refresh(): Promise<void> {
    loading ??= (async () => {
      setState('loading');
      try {
        const sent = Date.now();
        const res = await fetch(url, { cache: 'no-store' });
        noteServerTime(res, sent);
        const body = res.ok ? await res.json() : null;
        if (!Array.isArray(body?.levels)) { setState('offline'); return; }
        const levels = (body.levels as unknown[]).filter(valid);
        setList(() => levels.map(prepare));
        setState('ok');
        try { localStorage.setItem(key, JSON.stringify(levels)); } catch { /* storage full or unavailable */ }
      } catch {
        setState('offline');
      }
    })().finally(() => { loading = null; });
    return loading;
  }

  /** The first entry that fits: from the copy on the device, else from the server. */
  async function find(match: (x: T) => boolean): Promise<T | null> {
    const known = list().find(match);
    if (known) return known;
    await refresh();
    return list().find(match) ?? null;
  }

  return { list, state, refresh, find };
}
