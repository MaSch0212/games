// The stars of a level, from its par (the emptiest belt the solver knows) and the player's result, both in marbles. Marbles stay on the
// belt in threes, so Crates' fifth above par would mostly mean par itself. Three stars allow one three more, so that Optimal (par itself)
// is a step of its own. The server has the same rule: marblesStars in server/internal/leaderboard/leaderboard.go.

/** The most marbles for three and for two stars. */
export function starLimits(par) {
  const p = par > 1 ? par : 0; // 1 stands for a belt that was always empty (play.js resultOf)
  return { three: p + 3, two: p + Math.max(6, Math.round(p * 0.6)) };
}

export function starsFor(made, par) {
  const l = starLimits(par);
  return made <= l.three ? 3 : made <= l.two ? 2 : 1;
}
