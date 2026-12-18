// Bubbles: what each difficulty (Easy to Master) is generated from and judged by, shared by the campaign build
// (tools/bubbles/build-levels.mjs), Endless and the segments of Zen and Rush. The numbers were measured
// (docs/bubbles-generator.md): change them only with the checks there, before and after.

export const LABELS = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];

/**
 * Per tier, three parts:
 *
 * compose (compose.js): rows = the level's height range; cells = the bubble count it must land in (composeLevel tries
 * sub-seeds until it does); colors; grain = the target size of a colour patch (smaller: more groups, more shots);
 * chainRun = the longest one-colour run of a chain; stoneChain = the chance a chain is stones; layout, sym, ceil =
 * weights of the body layout, the symmetry and the ceiling style.
 *
 * structure (structure.js): cap = the most of the board one colour group (and, after bracing, one bubble) may clear;
 * anchors = how many anchor pairs an 'anchor' ceiling gets; keys = keystones placed (with a decoy each when it fits),
 * pair = the share of keystones that are pairs, share = what a keystone holds; neck = the level is rejected when one
 * bubble still holds more than this after the pass.
 *
 * judge (judge.js): par = the window a level's par must lie in; gap = the least greedy shots minus par (the
 * self-solving test); drop = the least drop share of the solution; band = the casual player's median shots minus par
 * must lie in it (the skill band); threeRate = the casual 3-star rate the star line aims at, threeFloor = the least
 * 3-star line as a share of the best known score; wantGap = the gap quality peaks at.
 */
export const TIERS = [
  {
    label: 'Easy',
    compose: { rows: [8, 14], cells: [55, 85], colors: [3, 3], grain: 9, chainRun: 3, stoneChain: 0, layout: { motifs: 0.5, shape: 0.3, mixed: 0.2 }, sym: { none: 0.35, mirror: 0.25, top: 0.2, glide: 0.2 }, ceil: { full: 0.2, gapped: 0.22, hooks: 0.14, split: 0.14, none: 0.08, stamp: 0.12, anchor: 0.1 } },
    structure: { cap: 0.6, anchors: [2, 2], keys: 0, neck: 0.75 },
    judge: { par: [3, 7], gap: 0, drop: 0.1, band: [0, 2], threeRate: 0.7, threeFloor: 0.62, wantGap: 0 },
  },
  {
    label: 'Medium',
    compose: { rows: [10, 17], cells: [70, 105], colors: [4, 4], grain: 7, chainRun: 3, stoneChain: 0.05, layout: { motifs: 0.45, shape: 0.3, mixed: 0.25 }, sym: { none: 0.4, mirror: 0.2, top: 0.2, glide: 0.2 }, ceil: { full: 0.16, gapped: 0.2, hooks: 0.14, split: 0.14, none: 0.08, stamp: 0.1, anchor: 0.18 } },
    structure: { cap: 0.5, anchors: [2, 2], keys: 0, neck: 0.65 },
    judge: { par: [5, 9], gap: 0, drop: 0.2, band: [0, 3], threeRate: 0.6, threeFloor: 0.6, wantGap: 1 },
  },
  {
    label: 'Hard',
    compose: { rows: [13, 22], cells: [105, 145], colors: [4, 4], grain: 5.2, chainRun: 2, stoneChain: 0.1, layout: { motifs: 0.4, shape: 0.35, mixed: 0.25 }, sym: { none: 0.45, mirror: 0.15, top: 0.2, glide: 0.2 }, ceil: { full: 0.14, gapped: 0.18, hooks: 0.12, split: 0.12, none: 0.06, stamp: 0.1, anchor: 0.28 } },
    structure: { cap: 0.45, anchors: [2, 3], keys: 1, pair: 0.5, share: [0.2, 0.45], neck: 0.6 },
    judge: { par: [7, 11], gap: 1, drop: 0.2, band: [1, 4], threeRate: 0.45, threeFloor: 0.6, wantGap: 1 },
  },
  {
    label: 'Expert',
    compose: { rows: [16, 27], cells: [140, 185], colors: [5, 5], grain: 4.2, chainRun: 2, stoneChain: 0.15, layout: { motifs: 0.35, shape: 0.4, mixed: 0.25 }, sym: { none: 0.5, mirror: 0.1, top: 0.2, glide: 0.2 }, ceil: { full: 0.12, gapped: 0.16, hooks: 0.12, split: 0.12, none: 0.05, stamp: 0.08, anchor: 0.35 } },
    structure: { cap: 0.4, anchors: [2, 3], keys: 1, pair: 0.3, share: [0.15, 0.4], neck: 0.55 },
    judge: { par: [10, 15], gap: 1, drop: 0.2, band: [2, 7], threeRate: 0.35, threeFloor: 0.6, wantGap: 2 },
  },
  {
    label: 'Master',
    compose: { rows: [21, 33], cells: [175, 240], colors: [5, 6], grain: 3.1, chainRun: 2, stoneChain: 0.15, layout: { motifs: 0.3, shape: 0.45, mixed: 0.25 }, sym: { none: 0.5, mirror: 0.1, top: 0.2, glide: 0.2 }, ceil: { full: 0.1, gapped: 0.16, hooks: 0.12, split: 0.12, none: 0.05, stamp: 0.07, anchor: 0.38 } },
    structure: { cap: 0.35, anchors: [2, 3], keys: 2, pair: 0.2, share: [0.15, 0.4], neck: 0.5 },
    judge: { par: [13, 24], gap: 2, drop: 0.2, band: [4, Infinity], threeRate: 0.3, threeFloor: 0.58, wantGap: 3 },
  },
];
