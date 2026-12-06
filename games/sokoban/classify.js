// Difficulty classifier. Turns the measurements from analyze.measure() into a score 0-100 and a label.
// It rates what makes a level hard for a person, not how big its search space is:
//
//   length  36  how long the plan is: half the number of box sessions (runs of pushes on one box), half the pushes.
//               Sessions count at most once per two pushes, so nudging boxes in turn does not look like a long plan.
//   tricks  30  detour pushes: pushes beyond what the distances from boxes to targets (and to the holes that get
//               filled) suggest, i.e. boxes that have to be parked, moved out of the way or taken the long way round.
//               Counts less when few boxes are involved: one box on a forced lap is no puzzle.
//   search  14  how far a greedy "push every box towards its target" player gets: positions it tries per push needed
//   danger  12  how easy it is to lose without noticing: lost positions next to the solution and overall
//   mechanics 8 special tiles the solution has to use
//
// Search and danger count less in short levels, where the dead ends are in plain sight.
// An open room with many boxes that can simply be pushed home scores low, however many positions it has.
export const LABELS = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];
export const THRESHOLDS = [14, 27, 42, 55]; // score boundaries between the five labels
export const WEIGHTS = { length: 36, tricks: 30, search: 14, danger: 12, mech: 8 };

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// m: result of measure(); used: mechanics the solution uses.
export function classify(m, used = []) {
  const sessions = Math.min(m.sessions, Math.max(1, m.pushes / 2));
  const length = 0.5 * clamp01(Math.log2(Math.max(sessions, 1)) / 5) + 0.5 * clamp01(Math.log2(Math.max(m.pushes, 3) / 3) / Math.log2(50));
  const tricks = clamp01(Math.sqrt(Math.max(m.detour, 0) / 36)) * (0.6 + 0.4 * clamp01((sessions - 1) / 5));
  const search = clamp01(Math.log10(Math.max(m.greedy / Math.max(m.pushes, 1), 1)) / 2.5) * (0.5 + 0.5 * length);
  const danger = clamp01(0.5 * m.lost + 1.2 * m.traps) * (0.2 + 0.8 * length);
  const mech = Math.min(used.length, 3) / 3;
  const parts = { length, tricks, search, danger, mech };
  let sum = 0;
  for (const k in WEIGHTS) sum += WEIGHTS[k] * parts[k];
  const score = Math.round(sum);
  let tier = 0;
  while (tier < THRESHOLDS.length && score >= THRESHOLDS[tier]) tier++;
  return { score, tier: tier + 1, label: LABELS[tier], parts };
}
