// The levels other players published. The last list from the server is kept on the device, so they play offline too.
import { createSignal } from 'solid-js';
import type { LevelDef, SharedLevel } from './types';

const KEY = 'games.sokoban.shared.v1';

function isShared(x: unknown): x is SharedLevel {
  const l = x as SharedLevel;
  return !!l && typeof l.id === 'string' && typeof l.name === 'string' && Array.isArray(l.rows) && l.rows.every((r) => typeof r === 'string') &&
    Number.isInteger(l.par) && l.par >= 1 && Number.isInteger(l.tier) && typeof l.label === 'string' && Array.isArray(l.mech);
}

function read(): SharedLevel[] {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)!);
    if (Array.isArray(s)) return s.filter(isShared);
  } catch { /* ignore */ }
  return [];
}

const [list, setList] = createSignal<SharedLevel[]>(read());
const [state, setState] = createSignal<'idle' | 'loading' | 'ok' | 'offline'>('idle');
let loading: Promise<void> | null = null;

/** The published levels, newest first: the server's latest answer, or the copy on the device. */
export const sharedLevels = list;
export const sharedState = state;

/** Asks the server for the current list. */
export function refreshShared(): Promise<void> {
  loading ??= (async () => {
    setState('loading');
    try {
      const res = await fetch('/api/levels/shared', { cache: 'no-store' });
      const body = res.ok ? await res.json() : null;
      if (!Array.isArray(body?.levels)) { setState('offline'); return; }
      const levels = body.levels.filter(isShared);
      setList(levels);
      setState('ok');
      try { localStorage.setItem(KEY, JSON.stringify(levels)); } catch { /* storage full or unavailable */ }
    } catch {
      setState('offline');
    }
  })().finally(() => { loading = null; });
  return loading;
}

/** The level as the game plays it. */
export const sharedDef = (l: SharedLevel): LevelDef =>
  ({ id: l.id, rows: l.rows, par: l.par, score: l.score, tier: l.tier, label: l.label, mech: l.mech, name: l.name });

/** Finds a published level, asking the server when the copy on the device does not have it. */
export async function findShared(id: string): Promise<SharedLevel | null> {
  const known = list().find((l) => l.id === id);
  if (known) return known;
  await refreshShared();
  return list().find((l) => l.id === id) ?? null;
}
