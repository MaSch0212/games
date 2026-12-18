# Bubbles: how the level generator should work, and what went wrong before

The generator (`web/src/bubbles/core/generator.js`, `tiers.js`, `classify.js`, `solver.js`, and
`tools/bubbles/build-levels.mjs` for the campaign) makes every level of the campaign, Endless, and the segments of Zen
and Rush. This document keeps what was measured about it, so a later change does not bring an old problem back. Read it
before changing the generator, the classifier, the solver's objective or the star thresholds, and **measure** a change
with the checks below before and after (a change that only looks right often moves nothing; see "Lessons").

The owner's direction (2026-12-18, `docs/bubbles-feature-ideas.md`): a casual game. Winning is easy, three stars take a
good game, the Optimal badge (par shots, three stars, no undo) is the challenge. Points reward few shots, drops over
pops and big single shots. Levels should look made by hand, differ from each other, and never solve themselves.

## Problems found in the generator of 2026-12 (research round 1, 2026-12-18)

Measured on the 50 campaign levels of that time and on raw candidates; the scripts were throwaway, the numbers are the
point.

- **Levels solved themselves.** A greedy player with no lookahead (always the shot that pops plus twice drops the most)
  needed exactly par shots in 25 of 50 levels and at most par + 1 in 41. On raw tier-3 candidates greedy hit par in 57 %.
  Only 8 % of the solutions' shots were setup shots (shots that pop nothing). A third of all shots came after the last
  big drop: a tail of shots that pop 3 to 6 bubbles each. Easy levels cleared about 20 bubbles per shot.
- **Difficulty measured size, not skill.** Greedy won about 98 % of games in tiers 1 to 4, so the classifier's win-rate
  term was nearly constant; the tier came from bubble count, colours and hidden rows.
- **One group held everything.** In 26 of 50 levels one colour group's removal cleared 75 % or more of the board
  (beads 100 %, snake 93 %). The pass that recolours lone bubbles to a neighbour's colour erased the singles and pairs
  that would have needed a setup shot.
- **Levels looked alike.** Every shape was a function of the distance from the middle, so silhouettes were centred and
  mirrored (28 of 50 exact mirrors, colours included); the edge columns held 8.8 % of the bubbles; the ceiling row was
  9.5 of 11 cells full on average. 33 of 50 levels had a near-twin (first-screen overlap above 0.8). Strands made 12 of
  50 levels, checker and chevron patterns 27 of 50. Mirrored levels repeat their decisions: 18 of 50 solutions had a
  mirrored pair of identical shots.
- **Special bubbles were placed at random.** Blast and row-breaker levels had drop shares of 0.04 to 0.11: the
  specials popped what was around them but held nothing up.
- **Variety rules did not see the repeats.** "At most two of a shape or pattern per tier" never fired in the feature
  chapters (one or two levels per tier there) and could not see that a block, a funnel and twins look the same in the
  first screen.
- **The solver's par is no score ceiling.** The solver minimises shots, not points; a greedy player often scored more
  points than the solver's solution. Star thresholds taken from the solution's points alone are too easy.
- **Cost per candidate:** about 110 ms on tier 1, 600 ms on tier 3, 930 ms on tier 5 (mostly the solver); about 1 in 9
  tier-5 candidates lands in tier 5. Endless runs the same pipeline in a web worker, so checks must stay cheap there.

## Lessons

- **Build structure and score it, together.** A prototype that carved a narrow waist and a colour vein into the shapes
  changed nothing measurable (greedy reached par on 240 instead of 247 of 434 seeds). Only a test that measures the
  structure (the gap between greedy and par, the drop share, the tail) makes it stick. Every new shape, pattern or
  special-bubble rule needs its effect on these numbers checked.
- **Keep the lone-bubble cleanup away from designed singles and pairs** (keystones): they are the puzzle.
- **Thresholds for points need a points-aware reference** (the best of the solver and several playouts), not the
  shortest solution's points.
- **Variety needs a fingerprint of the look, not shape names.**

## Checks to run after a change

Measure on a few hundred candidates per tier, before and after:

- greedy gap: greedy shots minus par (how often 0, 1, 2+), per tier;
- drop share (bubbles cleared by falling), tail share (shots after the last drop of 5 or more), setup-shot share;
- the largest share of the board one colour group clears;
- for feature chapters: the share of the solution's points the special bubbles' shots account for;
- first-screen overlap with the nearest other level, edge-column share, ceiling fill;
- par, solve time per candidate, and how many candidates are rejected.

(This section gets the commands once the measuring script lives in `tools/bubbles/`.)
