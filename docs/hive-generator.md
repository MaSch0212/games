# Hive's level generator: what was measured and decided

How Hive's levels are made (`web/src/hive/core/`), what was measured on the way and the review rounds that shaped it.
Read this before changing the generator, the solver or the rating.

## How it works

1. **Shape** (`shapes.js`): a few overlapping bumps on an ellipse, cut at a share of the positions, the largest piece
   kept; styles blob, mirror (odd widths keep the hex grid), ring (a hole in the middle); small holes punched inside
   for hole line clues.
2. **Honey** (`generator.js` `layout`): random with one smoothing pass, so honey clumps; more honey on harder tiers
   (honey shows no count).
3. **Marks**: every empty cell shows a count; with the `ring` feature `{n}`/`-n-` where it means something.
4. **Grow**: the solver runs with the tier's limits; when it gets stuck, a clue is added (a start cell, a line clue, a
   radius count) and the solver goes on from where it stopped.
5. **Thin**: clues are taken away in random order while the level stays solvable within the tier's limits and not
   above the tier's score: first half of them without trials (cheap), then the rest with the tier's limits within a
   budget of `max(120, 120000 / cells)` solves (deterministic, unlike a clock).
6. **Rate** (`classify.js`): the solver's steps give a score; a level that misses its tier is tried again (30 tries),
   the closest kept.

The solver (`solver.js`) deduces from what the player sees, in rising steps: one clue alone, two clues together
(bounds on the shared cells; placements joined when a `{}`/`-` mark is involved), a trial (assume a cell, follow single
clues to a contradiction), a nested trial. It never reads the clue under a cap it only assumed.

## Speed (2026-12-19)

Target: a 33 × 17 Master level in under 60 s on one core. `node tools/hive/bench.mjs --tier 5 --w 33 --h 17 --n 5`.

| Change | Full-size Master |
|---|---|
| First version (round-based solver, joins over 2^14 assignments) | minutes per attempt |
| Work queues, placements per clue joined by their shared cells, cached placements and joins | 34-734 s |
| Failed trials remembered with the cells they read; nested trials on the 24 most recent cells only | 10-235 s |
| Master's score ceiling (120 + 0.15 × capped); big Master boards (over 150 cells) without nested trials | 6-79 s |
| Pair checks by counting before building anything; two thinning passes; trials that follow single clues | median 23 s, max 48 s |

What cost the time each time: the join of two run-marked clues (fixed by grouping placements by their shared cells),
then the failing trial passes of the thinning solves (a removal that makes the level unsolvable ends in a full pass of
trials over the frontier), then level 2 inside trials. A finished full-size Master solves in about 12 ms; the
generator runs a few hundred solves of half-thinned boards.

## Review rounds

Each round: `node tools/hive/sample.mjs <dir> --seed <n> --png` makes 16 levels (every tier, sizes up to 33 × 17,
feature mixes) with pictures of the start and of the solution with the solver's steps; Opus reviewers judge them from
three views (how it plays, how it looks, whether the machinery is right); the findings are folded into the generator.

### Round 1 (2026-12-19)

Sample: 16 levels, seed 1. Reviewers: play (solved 8 by hand), look, machinery (an audit with its own measurements).

Found:

- **The score said little.** It counted solver rounds, and one round of single clues can open half the board; it did
  not grow with the board's size (a 461-cell "Expert" played like Medium-plus), and it depended on which deduction the
  solver happened to take first (one level scored 18 or 38).
- **Long stretches of easy moves:** on Hard and up, 80-180 cells opened before the first real deduction.
- **Cells no clue counts** (inner cells of honey clumps): only the honey total decided them, which is bookkeeping, not
  insight.
- **Every comb was the same egg**; mirror never worked on even widths, ring never made a ring, single cells hung off.
- **Honey lopsided** on small boards; line clues 15-25 cells long; two lines on one diagonal a cell apart (giving that
  cell away); numbers of two line clues of one cell on top of each other.
- A level asked for radius counts had none.
- Sound: no deduction found wrong.

Changed:

- **Score** (`classify.js`): a cost per hard step (two clues 1, with a run mark or the total 1.5, a trial 3 plus 0.5
  per cell of its chain beyond 3, a nested trial 10), halved and more when the step decides several cells or several
  trials work; summed and divided by `sqrt(capped / 100)` (at least 1). The solver takes every pair at a stuck point
  at once, and of the trials that work among the next few it takes the shortest chain, so the score no longer depends on
  the order. Tiers, calibrated on what the play reviewer felt against the new score of round 1's levels: Medium up to
  6 with no trial, Hard up to 14, Expert up to 22, Master above (ceiling 60). Stars from the hard steps and the size:
  `three = floor(hard / 12 + capped / 450)`, `two = three + 1 + floor(hard / 8 + capped / 450)`.
- **Shapes** (`shapes.js`): families (hexagon, lobes, ring, bean, flower, blob) with symmetry top to bottom (keeps the
  hex grid at any width), left to right on odd widths, or both; nubs pruned, bites filled, holes two steps inside and
  apart, bigger on big boards.
- **Honey**: nests placed far apart, 3-6 plus one per 30 cells, smoothed; a layout off by more than 30 points in a
  quarter of the board is made again; every cell gets an empty neighbour, so a clue counts it.
- **Clues**: `{}`/`-` on 60 % of the cells where they mean something; line clues at most 12 cells, no line holding
  another of its direction with one or two cells more, no two numbers on one cell's top edges; start cells spread.
- **Thinning** keeps the last clue of every asked feature, never leaves cells no clue counts (two at most on Hard and
  up), takes start cells and whole clues before run marks and `?` last, and when the level is still easier than asked
  gives the clues the budget missed another turn. `?` on up to 2 % + 6 % per tier of the empty cells.
- **A level uses what it was asked for**: each asked feature seeds one clue before the solver starts, and the solver's
  steps say which kinds of clue decided them; a level whose steps never use an asked feature, or (Hard and up) opens
  more than half the board in one run of easy moves, counts as off target and the generator tries again.

After: all 16 hit their tier but the full-size count-line-ring Master (Expert); every asked feature used; full-size
Master median 38 s, max 41 s (throttled to two cores at below-normal priority).
