// Difficulty classifier. Works on solver metrics, so thresholds can be tuned without regenerating levels.
//
// Score 0-100 from four ingredients:
//   search    45  how hard the solution is to find: 80% from "guided" (states a greedy, human-like search expands before
//                 it finds some solution; low = the solution is obvious) and 20% from the full BFS state count
//   length    20  how many pushes the optimal solution needs
//   boxes     15  number of boxes still to place
//   mechanics 20  how many different special mechanics the optimal solution has to use
export const LABELS = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];
export const THRESHOLDS = [18, 32, 45, 56]; // score boundaries between the five labels

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function classify({ states, pushes, boxes, used, guided }) {
  const bfs = clamp01((Math.log10(Math.max(states, 1)) - 1) / 4.5);
  const search = guided == null ? bfs : 0.8 * clamp01((Math.log10(Math.max(guided, 1)) - 1) / 3.2) + 0.2 * bfs;
  const length = clamp01(pushes / 40);
  const boxPart = clamp01((boxes - 1) / 5);
  const mech = clamp01((used?.length ?? 0) / 4);
  const score = Math.round(100 * (0.45 * search + 0.2 * length + 0.15 * boxPart + 0.2 * mech));
  let tier = 0;
  while (tier < THRESHOLDS.length && score >= THRESHOLDS[tier]) tier++;
  return { score, tier: tier + 1, label: LABELS[tier] };
}
