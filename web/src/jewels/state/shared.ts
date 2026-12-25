// The Jewels levels other players published (/api/jewels/levels/shared). The last list from the server is kept on the
// device, so they play offline too. As Bubbles'.
import { createSignal } from 'solid-js';
import type { JewelLevel } from '../levels';
import { isJewelLevel } from './server-level';

const KEY = 'games.jewels.shared.v1';

export type SharedJewelLevel = JewelLevel & { name: string; author: string; publishedAt: string };

/** The playable ones of a list; one without features comes without the field, or with null. */
const good = (all: unknown[]) => all.map((x) => ({ ...(x as SharedJewelLevel), features: (x as SharedJewelLevel | null)?.features ?? [] }))
  .filter((l) => isJewelLevel(l) && typeof l.name === 'string' && typeof l.author === 'string');

function read(): SharedJewelLevel[] {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)!);
    if (Array.isArray(s)) return good(s);
  } catch { /* storage unavailable or damaged: the server has the list */ }
  return [];
}

const [list, setList] = createSignal<SharedJewelLevel[]>(read());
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
      const res = await fetch('/api/jewels/levels/shared', { cache: 'no-store' });
      const body = res.ok ? await res.json() : null;
      if (!Array.isArray(body?.levels)) { setState('offline'); return; }
      const levels = good(body.levels);
      setList(levels);
      setState('ok');
      try { localStorage.setItem(KEY, JSON.stringify(levels)); } catch { /* storage full or unavailable */ }
    } catch {
      setState('offline');
    }
  })().finally(() => { loading = null; });
  return loading;
}

/** Finds a published level, asking the server when the copy on the device does not have it. */
export async function findShared(id: string): Promise<SharedJewelLevel | null> {
  const known = list().find((l) => l.id === id);
  if (known) return known;
  await refreshShared();
  return list().find((l) => l.id === id) ?? null;
}
