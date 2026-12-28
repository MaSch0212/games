// How hard a level is: how often somebody wins it who looks at the trays and opens what fits, but plans no further than one tap.
// A number of such games are played out, from careful to careless; the fullest the belt got in each says for every size of the belt how many
// would have been won. Together with how much there is to do that is the score.
import { featuresOf } from './features.js';
import { apply, isWon, load, start, taps } from './play.js';
import { makeRng } from './random.js';

export const TIERS = ['easy', 'medium', 'hard', 'expert', 'master'];
export const LABELS = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];
/** The score from which on a level is Medium, Hard, Expert, Master. */
export const LINES = [6.5, 10.5, 14.5, 18.5];
/** The middle of each tier's scores, what the generator aims at. */
export const AIM = [4.5, 8.5, 12.5, 16.5, 20.5];
export const tierOf = (score) => 1 + LINES.filter((l) => score >= l).length;
export const GAMES = 60;

/** The fullest belt (threes) of each game, the best first; a game in which nothing could be opened any more counts as never won. */
export function think(B, seed = 1, games = GAMES) {
  const rng = makeRng(seed), peaks = [];
  for (let g = 0; g < games; g++) {
    const slip = 0.3 + (3 * g) / games;
    let S = start(B);
    while (!isWon(B, S)) {
      let best = null, low = Infinity;
      for (const b of taps(B, S)) { const T = apply(B, S, b), v = load(B, T) + slip * rng(); if (v < low) { low = v; best = T; } }
      if (!best) break;
      S = best;
    }
    peaks.push(isWon(B, S) ? S.peak : Infinity);
  }
  return peaks.sort((a, b) => a - b);
}

/** The score with a belt of `room`, from the games played. */
export function scoreAt(B, peaks, room, features = featuresOf(B)) {
  const won = peaks.filter((p) => p <= room).length, odds = Math.log((peaks.length - won + 0.5) / (won + 0.5));
  return Math.max(0, 1.75 * (odds + 4.8) + 0.11 * B.boxes.length + 0.3 * features.length);
}

/** @param {import('./types').Board} B @returns {import('./types').Rating} */
export function rate(B, peaks = think(B)) {
  const features = featuresOf(B), score = Math.round(scoreAt(B, peaks, B.room, features) * 100) / 100;
  return { score, tier: tierOf(score), features };
}
