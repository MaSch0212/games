// The Bubbles levels other players published (/api/bubbles/levels/shared). The last list from the server is kept on
// the device, so they play offline too.
import { createSignal } from 'solid-js';
import { editorDef, EDITOR_COLS } from '../core/check.js';
import { LABELS } from '../core/tiers.js';
import type { BubbleLevel } from '../levels';

const KEY = 'games.bubbles.shared.v1';

export type SharedBubbleLevel = {
  id: string; name: string; author: string; rows: string[]; seed: number; powers?: boolean;
  par: number; shots: number; points: number; stars: number[]; tier: number; label: string; mech: string[]; publishedAt: string;
};

function isShared(x: unknown): x is SharedBubbleLevel {
  const l = x as SharedBubbleLevel;
  return !!l && typeof l.id === 'string' && typeof l.name === 'string' && Array.isArray(l.rows) && l.rows.every((r) => typeof r === 'string') &&
    Number.isInteger(l.seed) && Number.isInteger(l.par) && l.par >= 1 && Number.isInteger(l.shots) && Number.isInteger(l.tier) &&
    l.tier >= 1 && l.tier <= 5 && Array.isArray(l.stars) && l.stars.length === 3 && Array.isArray(l.mech);
}

function read(): SharedBubbleLevel[] {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)!);
    if (Array.isArray(s)) return s.filter(isShared);
  } catch { /* ignore */ }
  return [];
}

const [list, setList] = createSignal<SharedBubbleLevel[]>(read());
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
      const res = await fetch('/api/bubbles/levels/shared', { cache: 'no-store' });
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
export function sharedDef(l: SharedBubbleLevel): BubbleLevel & { name: string } {
  const def = editorDef(l);
  return {
    id: l.id, cols: EDITOR_COLS, seed: def.seed, rows: l.rows, ...(def.goal ? { goal: def.goal } : {}), ...(def.powers ? { powers: true } : {}),
    shots: l.shots, par: l.par, points: l.points, stars: l.stars, tier: l.tier, label: LABELS[l.tier - 1], solution: [], name: l.name,
  } as BubbleLevel & { name: string };
}

/** Finds a published level, asking the server when the copy on the device does not have it. */
export async function findShared(id: string): Promise<SharedBubbleLevel | null> {
  const known = list().find((l) => l.id === id);
  if (known) return known;
  await refreshShared();
  return list().find((l) => l.id === id) ?? null;
}
