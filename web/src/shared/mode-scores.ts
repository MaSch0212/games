// The modes without levels (Bubbles' Zen and Rush, Jewels' Classic, Zen, Rush, Whirl, Lanterns and Dig) on this device: each
// mode's result per day and its best, and the board in play, so it is there again next time. A mode either adds up ('sum': all
// days together are its total) or counts its best run ('best'). Each change is sent to the leaderboards (scores.ts:
// kept until the player is signed in).
import { createStore, reconcile, unwrap } from 'solid-js/store';
import { localDay, submitScore, type ScoreDay } from './scores';
import { openShelf } from './tabs';

type ModeData<B> = { days: Record<string, number>; best: number; board: B | null };

export function createModeScores<M extends string, B>(game: string, key: string, modes: Record<M, 'sum' | 'best'>, storage?: Storage, send = submitScore) {
  const names = Object.keys(modes) as M[];
  type Data = Record<string, ModeData<B>>;
  const parse = (s: any): Data => Object.fromEntries(names.map((m) => [m, { days: s?.[m]?.days || {}, best: Number(s?.[m]?.best) || 0, board: s?.[m]?.board ?? null }]));
  const [data, setData] = createStore<Data>(parse(null));
  /** The larger value of a day, and the best run. Whether any was larger. */
  const raise = (mode: string, day: string, value: number) => {
    if (!(value > (data[mode]!.days[day] ?? 0))) return false;
    setData(mode, 'days', day, value);
    return true;
  };
  const raiseBest = (mode: string, value: number) => { if (!(value > data[mode]!.best)) return false; setData(mode, 'best', value); return true; };
  // another tab's results, and the boards as they were left last. Results are added to what both tabs made, so every
  // change starts with catchUp
  const shelf = openShelf(key, (stored) => {
    const s = parse(stored);
    let more = false;
    for (const mode of names) {
      if (raiseBest(mode, s[mode]!.best)) more = true;
      for (const [day, value] of Object.entries(s[mode]!.days)) if (raise(mode, day, value)) more = true;
      setData(mode, 'board', reconcile(s[mode]!.board) as never);
    }
    return more;
  }, storage);
  setData(parse(shelf.read()));
  const persist = () => shelf.write(unwrap(data));
  return {
    /** Every day of a mode together. */
    total: (mode: M) => Object.values(data[mode]!.days).reduce((a, b) => a + b, 0),
    best: (mode: M) => data[mode]!.best,
    board: (mode: M): B | null => data[mode]!.board,
    /** The board in play, or null: none any more. */
    keep(mode: M, board: B | null) { shelf.catchUp(); setData(mode, 'board', board as never); persist(); },
    /** A mode that adds up: points earned now (today, by the player's clock), and the board after it. */
    add(mode: M, points: number, board: B) {
      shelf.catchUp();
      const day = localDay(), today = (data[mode]!.days[day] ?? 0) + points;
      if (points > 0) setData(mode, 'days', day, today);
      setData(mode, 'board', board as never);
      persist();
      if (points > 0) send(game, mode, today, day);
    },
    /** A mode that counts its best: a run is over. Returns whether it beat the best. */
    record(mode: M, value: number) {
      shelf.catchUp();
      const day = localDay(), isBest = raiseBest(mode, value);
      if (raise(mode, day, value)) send(game, mode, value, day);
      persist();
      return isBest;
    },
    /** Results from the account (other devices): per day the larger value; the best too. Whether any was. */
    merge(days: ScoreDay[]) {
      shelf.catchUp();
      let changed = false;
      for (const d of days) {
        if (d.game !== game || !names.includes(d.mode as M)) continue;
        if (raise(d.mode, d.day, d.value)) changed = true;
        if (modes[d.mode as M] === 'best' && raiseBest(d.mode, d.value)) changed = true;
      }
      if (changed) persist();
      return changed;
    },
  };
}
