// Levels in play, on this device only (never synced): the cells opened, the mistakes, the time so far and the tips
// (held, the next one's charge, whether one was used), written
// after every move and cleared at a win or a restart. Each entry carries a hash of the level's layout and is dropped
// when the level changed (Hive is in Beta: levels may be made anew).
import { createSignal } from 'solid-js';

const KEY = 'games.hive.progress';
export type TipState = { held: number; charge: number; used: boolean };
type Entry = { hash: string; open: string; mistakes: number; ms: number; tips?: TipState };
type Layout = { id: string; rows: string[]; marks: string[]; lines: unknown[]; patches?: string[]; tiling?: string; blocks?: string[] };

export function layoutHash(lv: Layout) {
  let h = 2166136261;
  // a hexagon level (no tiling) keeps the hash it had before there were tilings
  const tiling = lv.tiling ? '|' + lv.tiling + '|' + (lv.blocks ?? []).join('/') : '';
  for (const ch of lv.rows.join('/') + '|' + lv.marks.join('/') + '|' + JSON.stringify(lv.lines) + (lv.patches ? '|' + lv.patches.join('/') : '') + tiling) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
}

export function createProgress(storage?: Storage) {
  const st = () => storage ?? localStorage;
  const read = (): Record<string, Entry> => { try { return JSON.parse(st().getItem(KEY)!) || {}; } catch { return {}; } };
  let all = read();
  const [revision, setRevision] = createSignal(0);
  const write = () => { try { st().setItem(KEY, JSON.stringify(all)); } catch { /* storage full or off */ } setRevision((r) => r + 1); };
  return {
    revision,
    /** Whether a level has a game in play kept (the hub marks it). */
    inProgress: (id: string) => { revision(); return !!all[id]; },
    /** The kept game of a level, or null (none, or the level changed since). */
    load(lv: Layout): { open: Uint8Array; mistakes: number; ms: number; tips?: TipState } | null {
      const e = all[lv.id];
      if (!e) return null;
      if (e.hash !== layoutHash(lv)) { delete all[lv.id]; write(); return null; }
      return { open: Uint8Array.from(e.open, (ch) => (ch === '1' ? 1 : 0)), mistakes: e.mistakes, ms: e.ms, tips: e.tips };
    },
    store(lv: Layout, play: { open: Uint8Array; mistakes: number }, ms: number, tips?: TipState) {
      all[lv.id] = { hash: layoutHash(lv), open: Array.from(play.open).join(''), mistakes: play.mistakes, ms: Math.round(ms), ...(tips ? { tips: { ...tips, charge: Math.round(tips.charge) } } : {}) };
      write();
    },
    clear(id: string) { if (all[id]) { delete all[id]; write(); } },
    /** Rereads the store (another tab changed it). */
    reload() { all = read(); setRevision((r) => r + 1); },
  };
}

export const progress = createProgress();
