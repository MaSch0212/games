// The Marbles levels other players published (/api/marbles/levels/shared). The last list from the server is kept on the
// device, so they play offline too. As Bubbles'.
import { createSignal } from 'solid-js';
import { compile } from '../core/board.js';
import { LABELS } from '../core/classify.js';
import type { Layout } from '../core/types';
import type { MarblesLevel } from '../levels';
import { copyLayout, isLayout, isTier } from './server-level';

const KEY = 'games.marbles.shared.v1';

export type SharedMarblesLevel = Layout & { id: string; name: string; author: string; par: number; tier: number; label: string; features: string[]; publishedAt: string };

function isShared(x: unknown): x is SharedMarblesLevel {
  const l = x as SharedMarblesLevel;
  return isLayout(x) && typeof l.id === 'string' && typeof l.name === 'string' && Number.isInteger(l.par) && l.par >= 1 && isTier(l.tier) && Array.isArray(l.features) && !compile(l).errors;
}

function read(): SharedMarblesLevel[] {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)!);
    if (Array.isArray(s)) return s.filter(isShared);
  } catch { /* ignore */ }
  return [];
}

const [list, setList] = createSignal<SharedMarblesLevel[]>(read());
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
      const res = await fetch('/api/marbles/levels/shared', { cache: 'no-store' });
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
export function sharedDef(l: SharedMarblesLevel): MarblesLevel & { name: string } {
  return { id: l.id, ...copyLayout(l), par: l.par, tier: l.tier, label: LABELS[l.tier - 1], features: l.features, name: l.name };
}

/** The level by its id, from the list or, when it is not in there, from the server's current one. */
export async function findShared(id: string): Promise<SharedMarblesLevel | null> {
  const here = () => list().find((l) => l.id === id) ?? null;
  if (!here()) await refreshShared();
  return here();
}
