// Bubbles Zen and Rush on this device: Zen's points per day (all days together are the total) and the board in play,
// so it is there again next time; Rush's best run per day and overall. Each change is sent to the leaderboards
// (shared/scores: kept until the player is signed in).
import { createStore, unwrap } from 'solid-js/store';
import { localDay, onAccountScores, submitScore, type ScoreDay } from '../../shared/scores';
import { synced } from '../../shared/synced';

const KEY = 'games.bubbles.arcade.v1';
/** A Zen board as core/arcade.js boardRows and restoreBoard keep it. */
export type SavedBoard = { rows: string[]; rng: number; wait?: number; seg: number; cur: number; next: number; shots: number; points: number; tier: number };
type Data = {
  zen: { days: Record<string, number>; board: SavedBoard | null };
  rush: { days: Record<string, number>; best: number };
};
const empty = (): Data => ({ zen: { days: {}, board: null }, rush: { days: {}, best: 0 } });

export function createArcade(storage?: Storage, send = submitScore) {
  const read = (): Data => {
    try {
      const s = JSON.parse((storage ?? localStorage).getItem(KEY)!);
      if (s && typeof s === 'object') {
        return { zen: { days: s.zen?.days || {}, board: s.zen?.board ?? null }, rush: { days: s.rush?.days || {}, best: s.rush?.best | 0 } };
      }
    } catch { /* ignore */ }
    return empty();
  };
  const [data, setData] = createStore<Data>(read());
  const persist = () => { try { (storage ?? localStorage).setItem(KEY, JSON.stringify(unwrap(data))); } catch { /* unavailable */ } };
  return {
    /** All Zen points, every day together. */
    zenTotal: () => Object.values(data.zen.days).reduce((a, b) => a + b, 0),
    zenToday: () => data.zen.days[localDay()] ?? 0,
    zenBoard: () => data.zen.board,
    /** Points earned now (today, by the player's clock), and the board after it. */
    addZen(points: number, board: SavedBoard) {
      const day = localDay();
      const today = (data.zen.days[day] ?? 0) + points;
      if (points > 0) setData('zen', 'days', day, today);
      setData('zen', 'board', board);
      persist();
      if (points > 0) send('bubbles', 'zen', today, day);
    },
    clearZenBoard() { setData('zen', 'board', null); persist(); },
    /** Results from the account (other devices): per day the larger value; Rush's best too. Whether any was. */
    merge(days: ScoreDay[]) {
      let changed = false;
      for (const d of days) {
        if (d.game !== 'bubbles' || (d.mode !== 'zen' && d.mode !== 'rush')) continue;
        if (d.value > (data[d.mode].days[d.day] ?? 0)) { setData(d.mode, 'days', d.day, d.value); changed = true; }
        if (d.mode === 'rush' && d.value > data.rush.best) { setData('rush', 'best', d.value); changed = true; }
      }
      if (changed) persist();
      return changed;
    },
    rushBest: () => data.rush.best,
    /** A Rush run that lasted `ms`. Returns whether it beat the best. */
    recordRush(ms: number) {
      const day = localDay();
      const isBest = ms > data.rush.best;
      if (isBest) setData('rush', 'best', ms);
      if (ms > (data.rush.days[day] ?? 0)) { setData('rush', 'days', day, ms); send('bubbles', 'rush', ms, day); }
      persist();
      return isBest;
    },
  };
}

export const arcade = createArcade();
onAccountScores((days) => { if (arcade.merge(days)) synced(); });

/** A time in ms as m:ss (h:mm:ss from an hour). */
export function clock(ms: number) {
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
