// The Easter egg hunt: during Easter week about every third campaign level hides an egg on a floor tile; walking onto
// it finds it. Which levels and where depends on the level and the year, so every player hunts the same eggs. The eggs
// found are kept on this device, per year.
import { createSignal } from 'solid-js';
import { K, parseLevel } from '../core/engine.js';
import { holiday, now } from '../../shared/holiday';

const key = (year: number) => `games.sokoban.eggs.${year}`;

// FNV-1a: a small stable hash of a text
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

type Level = {
  w: number; h: number; n: number; kind: ArrayLike<number>; target: ArrayLike<number>; start: { p: number; bp: number[] }; mech: string[];
  paint?: ArrayLike<number>; exit?: ArrayLike<number>; sticky?: ArrayLike<number>; beams?: number[][];
};

/**
 * The cell of the egg hidden in a level in a year, or -1. Only on a plain floor tile (no target, paint, exit, sticky
 * target or laser beam, no box, not the start) the player can walk to from the start, boxes left aside.
 */
export function eggCell(id: string, L: Level, year: number): number {
  const h = hash(`${id}:${year}`);
  if (h % 3 !== 0) return -1;
  const beam = new Set((L.beams ?? []).flat()); // a laser could keep the player off it
  const plain = (k: number) => L.kind[k] === K.FLOOR && !L.target[k] && !L.paint?.[k] && !L.exit?.[k] && !L.sticky?.[k] && !beam.has(k);
  const seen = new Set([L.start.p]), stack = [L.start.p], cells: number[] = [];
  while (stack.length) {
    const k = stack.pop()!;
    const x = k % L.w, y = (k / L.w) | 0;
    if (plain(k) && k !== L.start.p && !L.start.bp.includes(k)) cells.push(k);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, nk = ny * L.w + nx;
      if (nx < 0 || ny < 0 || nx >= L.w || ny >= L.h || seen.has(nk) || L.kind[nk] === K.WALL) continue;
      seen.add(nk);
      stack.push(nk);
    }
  }
  if (!cells.length) return -1;
  cells.sort((a, b) => a - b);
  return cells[(h >>> 8) % cells.length];
}

export function createEggs(storage?: Storage) {
  const read = (year: number): string[] => {
    try {
      const v = JSON.parse((storage ?? localStorage).getItem(key(year))!);
      return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
    } catch { return []; }
  };
  const [version, setVersion] = createSignal(0);
  return {
    /** The ids of the levels whose egg was found in `year`. */
    found(year: number): string[] { version(); return read(year); },
    has: (year: number, id: string) => { version(); return read(year).includes(id); },
    find(year: number, id: string) {
      const list = read(year);
      if (list.includes(id)) return list.length;
      list.push(id);
      try { (storage ?? localStorage).setItem(key(year), JSON.stringify(list)); } catch { /* storage unavailable */ }
      setVersion((v) => v + 1);
      return list.length;
    },
  };
}
export const eggs = createEggs();

/** The year of the egg hunt going on now, or null (not Easter, or the decorations are off). */
export const huntYear = (): number | null => (holiday() === 'easter' ? now().getFullYear() : null);

/** How many of the campaign's levels hide an egg in `year`. */
export function eggCount(levels: { id: string; rows: string[] }[], year: number): number {
  let n = 0;
  for (const l of levels) {
    if (hash(`${l.id}:${year}`) % 3 !== 0) continue;
    if (eggCell(l.id, parseLevel(l.rows) as Level, year) >= 0) n++;
  }
  return n;
}
