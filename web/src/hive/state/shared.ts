// The Hive levels other players published (/api/hive/levels/shared). The last list from the server is kept on the
// device, so they play offline too. As Bubbles'.
import { createSignal } from 'solid-js';
import { TIERS } from '../core/classify.js';
import type { HiveLevel } from '../levels';

const KEY = 'games.hive.shared.v1';

export type SharedHiveLevel = {
  id: string; name: string; author: string; w: number; h: number; rows: string[]; marks: string[]; lines: [number, number, string, string][];
  patches?: string[]; tiling?: 'oct' | 'blocks'; blocks?: string[];
  tier: number; label: string; stars: number[]; par: number; features: string[]; publishedAt: string;
};

const strings = (a: unknown) => Array.isArray(a) && a.every((r) => typeof r === 'string');

function isShared(x: unknown): x is SharedHiveLevel {
  const l = x as SharedHiveLevel;
  return !!l && typeof l.id === 'string' && typeof l.name === 'string' && Number.isInteger(l.w) && Number.isInteger(l.h) &&
    strings(l.rows) && l.rows.length === l.h && strings(l.marks) && l.marks.length === l.h && Array.isArray(l.lines) &&
    (l.patches === undefined || (strings(l.patches) && l.patches.length === l.h)) &&
    (l.tiling === undefined || l.tiling === 'oct' || (l.tiling === 'blocks' && strings(l.blocks) && l.blocks!.length === l.h)) && Number.isInteger(l.tier) && l.tier >= 1 && l.tier <= 5 && Array.isArray(l.stars) && l.stars.length === 2 &&
    Number.isInteger(l.par) && l.par >= 1 && Array.isArray(l.features);
}

function read(): SharedHiveLevel[] {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)!);
    if (Array.isArray(s)) return s.filter(isShared);
  } catch { /* ignore */ }
  return [];
}

const [list, setList] = createSignal<SharedHiveLevel[]>(read());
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
      const res = await fetch('/api/hive/levels/shared', { cache: 'no-store' });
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
export function sharedDef(l: SharedHiveLevel): HiveLevel & { name: string } {
  return {
    id: l.id, w: l.w, h: l.h, rows: l.rows, marks: l.marks, lines: l.lines, ...(l.patches ? { patches: l.patches } : {}),
    ...(l.tiling ? { tiling: l.tiling } : {}), ...(l.tiling === 'blocks' ? { blocks: l.blocks } : {}), tier: l.tier, label: TIERS[l.tier - 1],
    stars: [l.stars[0], l.stars[1]], par: l.par, features: l.features, name: l.name,
  };
}

/** Finds a published level, asking the server when the copy on the device does not have it. */
export async function findShared(id: string): Promise<SharedHiveLevel | null> {
  const known = list().find((l) => l.id === id);
  if (known) return known;
  await refreshShared();
  return list().find((l) => l.id === id) ?? null;
}
