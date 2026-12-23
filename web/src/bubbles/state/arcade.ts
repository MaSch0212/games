// Bubbles Zen and Rush on this device: Zen's points per day (all days together are the total) and the board in play,
// so it is there again next time; Rush's best run per day and overall. Each change is sent to the leaderboards
// (shared/scores: kept until the player is signed in).
import { createStore, reconcile, unwrap } from 'solid-js/store';
import { localDay, onAccountScores, submitScore, type ScoreDay } from '../../shared/scores';
import { synced } from '../../shared/synced';
import { openShelf } from '../../shared/tabs';

const KEY = 'games.bubbles.arcade.v1';
/** A Zen board as core/arcade.js boardRows and restoreBoard keep it. */
export type SavedBoard = { rows: string[]; rng: number; wait?: number; seg: number; cur: number; next: number; shots: number; points: number; tier: number };
type Data = {
  zen: { days: Record<string, number>; board: SavedBoard | null };
  rush: { days: Record<string, number>; best: number };
};
const empty = (): Data => ({ zen: { days: {}, board: null }, rush: { days: {}, best: 0 } });

export function createArcade(storage?: Storage, send = submitScore) {
  const parse = (s: any): Data => (s && typeof s === 'object'
    ? { zen: { days: s.zen?.days || {}, board: s.zen?.board ?? null }, rush: { days: s.rush?.days || {}, best: s.rush?.best | 0 } }
    : empty());
  const [data, setData] = createStore<Data>(empty());
  /** The larger value of a day, and Rush's best. Whether any was larger. */
  const raise = (mode: 'zen' | 'rush', day: string, value: number) => {
    if (!(value > (data[mode].days[day] ?? 0))) return false;
    setData(mode, 'days', day, value);
    return true;
  };
  const raiseBest = (ms: number) => { if (ms <= data.rush.best) return false; setData('rush', 'best', ms); return true; };
  // another tab's points and runs, and the Zen board as it was left last. Points are added to what both tabs made, so
  // every change starts with catchUp
  const shelf = openShelf(KEY, (stored) => {
    const s = parse(stored);
    let more = raiseBest(s.rush.best);
    for (const mode of ['zen', 'rush'] as const) for (const [day, value] of Object.entries(s[mode].days)) if (raise(mode, day, value)) more = true;
    setData('zen', 'board', reconcile(s.zen.board));
    return more;
  }, storage);
  setData(parse(shelf.read()));
  const persist = () => shelf.write(unwrap(data));
  return {
    /** All Zen points, every day together. */
    zenTotal: () => Object.values(data.zen.days).reduce((a, b) => a + b, 0),
    zenToday: () => data.zen.days[localDay()] ?? 0,
    zenBoard: () => data.zen.board,
    /** Points earned now (today, by the player's clock), and the board after it. */
    addZen(points: number, board: SavedBoard) {
      shelf.catchUp();
      const day = localDay();
      const today = (data.zen.days[day] ?? 0) + points;
      if (points > 0) setData('zen', 'days', day, today);
      setData('zen', 'board', board);
      persist();
      if (points > 0) send('bubbles', 'zen', today, day);
    },
    clearZenBoard() { shelf.catchUp(); setData('zen', 'board', null); persist(); },
    /** Results from the account (other devices): per day the larger value; Rush's best too. Whether any was. */
    merge(days: ScoreDay[]) {
      shelf.catchUp();
      let changed = false;
      for (const d of days) {
        if (d.game !== 'bubbles' || (d.mode !== 'zen' && d.mode !== 'rush')) continue;
        if (raise(d.mode, d.day, d.value)) changed = true;
        if (d.mode === 'rush' && raiseBest(d.value)) changed = true;
      }
      if (changed) persist();
      return changed;
    },
    rushBest: () => data.rush.best,
    /** A Rush run that lasted `ms`. Returns whether it beat the best. */
    recordRush(ms: number) {
      shelf.catchUp();
      const day = localDay();
      const isBest = raiseBest(ms);
      if (raise('rush', day, ms)) send('bubbles', 'rush', ms, day);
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
