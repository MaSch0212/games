// The stars of a level, from its par (the emptiest belt the solver knows), the belt's room and the player's result, in marbles. Three
// stars reach two thirds of the way from par to a full belt, as nobody can know every tray to come like the solver does; Optimal is
// par itself. Two stars: the belt was never quite full. Marbles stay on the belt in threes, and each step is one three at least.
// The server has the same rule: marblesStars in server/internal/leaderboard/leaderboard.go.

/** The most marbles for three and for two stars; `room`: the belt's, in threes (a level's `room`). */
export function starLimits(par, room) {
  const p = par > 1 ? par : 0, full = room * 3; // a par of 1 stands for a belt that was always empty (play.js resultOf)
  const three = p + Math.max(3, Math.floor(((full - p) * 2) / 9) * 3);
  return { three, two: Math.max(three + 3, full - 3) };
}

export function starsFor(made, par, room) {
  const l = starLimits(par, room);
  return made <= l.three ? 3 : made <= l.two ? 2 : 1;
}
