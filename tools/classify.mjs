// Difficulty classifier. Works on solver metrics, so thresholds can be tuned without regenerating levels.
//
// Score 0-100 from four ingredients:
//   search    45  how large a state space the solver had to explore (log scale): many plausible-looking wrong moves
//   length    20  how many pushes the optimal solution needs
//   boxes     15  number of boxes still to place
//   mechanics 20  how many different special mechanics the optimal solution has to use
export const LABELS = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];
export const THRESHOLDS = [18, 32, 45, 56]; // score boundaries between the five labels

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function classify({ states, pushes, boxes, used }) {
  const search = clamp01((Math.log10(Math.max(states, 1)) - 1) / 4.5);
  const length = clamp01(pushes / 40);
  const boxPart = clamp01((boxes - 1) / 5);
  const mech = clamp01((used?.length ?? 0) / 4);
  const score = Math.round(100 * (0.45 * search + 0.2 * length + 0.15 * boxPart + 0.2 * mech));
  let tier = 0;
  while (tier < THRESHOLDS.length && score >= THRESHOLDS[tier]) tier++;
  return { score, tier: tier + 1, label: LABELS[tier] };
}
