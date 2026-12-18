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

## Research round 2: judging, stars and shot limits (2026-12-18)

Measured on 295 candidates of the old generator under the new rules (hit box 0.6, points, stones that need not go).
A "casual" simulated player stands in for a real one: it picks good shots with some noise, sees only 60 % of the drops,
misses its aim by up to 2.5 degrees on 12 % of shots and remembers the swap half the time.

- **Shot limits were too tight for a casual game.** With the old slack rule the casual player lost 25 % of Hard games
  and 55 % of Master games. `shots = max(par + 4, the casual player's 90th percentile of shots + 2)` wins 98 to 100 % in
  every tier (limit minus par: about 4 on Easy, 13 on Master).
- **The best score needs several players.** The solver's shortest solution reached the best known score in only about
  half the levels; a casual playout or a points-greedy player often scored more. A cheap reference that is within 1 to
  3 % of a thorough one: the solver's winning layer finished and searched for points, plus greedy, points-greedy and 8
  casual games.
- **Fixed star fractions do not work per level.** 3 stars at 80 % of the reference gave a casual 3-star rate of 62 % on
  Easy but 9 % on Master, and on Master it ranged from 0 to 33 % between levels. Per-level lines from the casual
  player's scores work: three stars at the casual score reached with a rate of 60 / 50 / 40 / 35 / 30 % per tier
  (kept between 0.75 to 0.6 and 0.92 of the reference, and never above the best par-shot score, so Optimal can always be
  had); two stars at the casual 15th percentile. Store them in the level (`stars: [two, three]`).
- **The points scheme is balanced.** Drops earn 55 to 60 % of the points from about 40 % of the bubbles; the shot bonus
  is about 30 % and does not drown out good shooting.
- **Win rate cannot set the tier** (it is about 1 everywhere once limits are generous). The tier is what the level was
  generated for; acceptance checks a skill band (the casual player's median shots minus par per tier: Easy 0 to 2,
  Medium 0 to 3, Hard 1 to 5, Expert 2 to 7, Master 4 or more). Tiers 3 and 4 overlapped heavily: their settings must
  differ more.
- **Reject what solves itself:** from Hard up a greedy gap of at least 1 (Master 2); a drop share of at least 0.2 (Easy
  0.1); a tail of at most half the shots; a biggest shot of at least 10 % of the board. 56 to 85 % of candidates pass.
- **Variety by fingerprint.** A distance from the first-screen silhouette (mirror-invariant), the width profile, colour
  texture and how the level plays: under 0.12 are twins, under 0.3 look-alikes. Assembling the campaign from a pool
  (about 3 accepted candidates per slot), best quality first with a penalty for looking like the last three levels,
  raised the mean quality from 0.67 to 0.90 and removed most look-alike neighbours.
- **Cost:** the extra checks (greedy run, structure, 8 casual games) cost about as much as the old classifier's 24
  playouts, so Endless can afford them; the thorough points search (0.7 to 4.4 s) is for the campaign build only.

## Research round 2: the look (2026-12-18)

A prototype composer built levels from parts: a ceiling (full, gapped, stone hooks, split, none, or a ceiling motif), a
body of hand-drawn motifs hanging on chains (37 of them: bell, jellyfish, key, fish, lantern, umbrella, ...), or an
asymmetric full-width shape (lean, sweep, wedge, hug one wall, two rooms, L, stairs, band), with symmetry as a setting
(none, mirror, top half only, glide) and colours given per part (patches, outlines, bands), never mirrored. Tall levels
are a stack of rooms held by chains. Measured on 100 composed levels against the old generator:

| | old generator | composer |
|---|---|---|
| levels with a near-twin (first-screen overlap above 0.8) | 69 of 100 | 9 of 100 |
| mean overlap with the nearest other level | 0.86 | 0.64 |
| share of bubbles in the edge columns (even spread: about 0.19) | 0.08 | 0.17 |
| shapes exactly mirrored | 86 of 100 | 8 of 100 |

All 100 solved at the usual cost (about 120 ms on Easy to 770 ms on Master). Greedy matched par less often from Hard up:
chains and off-centre masses make real choices.

- **Pictures make keystones.** A motif on one chain is one group holding everything: about 40 % of composed levels had a
  group clearing 75 % or more. The structure pass must split chains, use two anchors and cap that share per tier.
- **Composed levels came out small:** Master par 8.4 against 11 to 21 before. The cell budget must rise with the tier.
- **A one-colour ceiling makes a one-shot level.** Ceilings and shelves need small colour patches.
- **Fine colour patches hide the picture**; outlines in one colour with patches inside keep a motif readable.
- **Repair chains can grow into long one-colour ropes** (7 to 9 bubbles); cap their length.
- **Narrow motifs get overused** (about 10 times in 100 levels each); cap each motif in the campaign.
- **Dense full-width shapes still look alike** (overlap about 0.75): the fingerprint check is still needed.

## Research round 2: special bubbles (2026-12-18)

Measured on 360 candidates per feature (tiers 1 to 3) and 72 mixed levels per tier on tiers 4 and 5. The test a special
must pass: the solution sets it off, that shot drops bubbles, and it is not what the greedy player shoots first.

- **Random placement wasted specials.** The old generator left 15 to 30 % of specials unused by the solution (in
  tier-4/5 mixes 23 % of breakers and 35 % of rainbows), and the greedy player's first shot set off 24 to 45 % of them.
  Only 33 to 41 % of feature levels passed the test.
- **Placing by structure alone helps little.** What works are two cheap filters: skip any spot that the greedy
  player's first shot would set off (from tier 2 up), and after solving turn every special the solution never used
  back into a colour, then solve once more. With both, 88 to 95 % of tier-2/3 feature levels pass, and a good level
  costs less solver time than before (blast 1.4 s against 3.6 s, rainbow 2.1 s against 6.0 s). The second solve is the
  authority: drop the level if the chapter's special was pruned away.
- **Rules that held up:** a row breaker on row 2 or lower in a row of at least 5 bubbles, where the row and what falls
  with it clear at most 55 % of the board, scored by what falls per bubble of the row (a waist); a blast 1 to 3 bubbles
  deep (never on the frontier) whose ring cuts at least 2 bubbles loose and clears at most 60 %, next to a group that
  reaches the frontier; a rainbow at most 1 deep touching groups of 2 or more in at least two colours, the combo
  clearing at most 55 % (40 % from tier 3 is safer: a rainbow easily makes a near-win shot).
- **Fewer specials survive than were asked for:** on average 1.3 to 1.9 blasts, 1.1 to 1.4 breakers, 2.0 to 2.3
  rainbows. Ask for blast 1 to 2, breaker 1 to 2, rainbow 1 to 3.
- **Big bombs:** random cells in the bottom two rows already give the "now or later" choice in about 40 % of levels;
  a look-ahead placement bought nothing. A bottom bomb pops 15 to 20 % of the bubbles but drops almost nothing, so do
  not judge bombs by drops: accept the level when the solution uses the bomb.
- **Stones:** they always fall with a big shot, so "used" means nothing; judge them by the greedy gap. A stone on the
  lowest open cell of the biggest keystone group (a shield) helped most, a little. Stones in the ceiling are a look,
  not a difficulty tool.
- **Specials do not deepen decisions** by themselves: the greedy gap stayed at the plain level. They add points and
  drops; the self-solving test is still needed.
- **Fewer seeds are usable** (25 to 43 % give a feature level, against 49 to 60 %), but a refused spot is refused
  before the solver runs, so it costs almost nothing. Endless, Zen and Rush need a fallback (plain bubbles, or
  specials without the prune step).

## Research round 2: structure (2026-12-18)

Measured on 80 seeds per tier, the same seeds in every variant (2,800 solved levels). The structure pass runs on the
plain grid after shaping and colouring, costs 13 to 42 ms, and finds what holds what with a dominator tree (a cell's
"mass" is what falls when it goes; checked against brute force on 20,000 cells).

- **Anchor ceilings are the strongest lever.** The ceiling row becomes stones except 2 or 3 anchors, each with one stem
  bubble below holding the old ceiling. With anchor and stem a same-colour pair, Master levels went from greedy == par
  in 34 % to 4 to 21 %, the tail fell from about 0.25 to 0.11 to 0.17 and the drop share rose, with the casual player
  still winning 80 to 90 %. Anchors made of two different colours (two lone bubbles to set up) made levels too hard:
  the casual win rate fell to 33 to 46 %. Use anchor ceilings as one ceiling style among several, not on every level.
- **A cap on what one group clears (the budget) does most of the work on Easy and Medium.** Recolouring one or two
  bubbles of a group that clears too much (cap 0.6 on Easy down to 0.35 on Master) took the largest one-shot clear
  from 0.85 to 0.51 on Easy, greedy == par from 82 % to 54 %, and nearly every candidate now reaches its tier's minimum
  par (fewer rejected candidates). It cannot fix a one-bubble neck right under the ceiling: reject those.
- **Keystones and decoys add little beyond the budget**, a bit on Expert and Master. Natural keystones are rare (a hex
  board with a full ceiling holds every cell from two sides), so placing one needs a carved waist. Whether a keystone is
  one bubble or a pair makes no difference: the player waits, and the swap covers the colour.
- **Stone frames down the walls hurt:** bubbles stuck to a frame never fall, so the drop share fell and the tail grew.
  Decoration only.
- **Setup shots** rise only with anchor ceilings (up to 19 % on Master); real setup play needs other levers too.
- **Star rates fall a lot** once levels have structure (casual 3-star rate on Master from 57 % to 17 to 42 % with
  fixed 80 % thresholds): stars must be calibrated per level (round 2, judging).
- **Par from a beam of 120** can come out 1 or 2 above a wider search on anchor levels: confirm par with the tight beam
  before shipping.

## Research round 3: feature chapters, Endless, Zen and Rush (2026-12-18)

The round-2 parts put together: compose, structure, place specials, solve, turn unused specials back into colours,
solve again (this solve decides), judge, test the special.

- **Search each level once.** Judging searched the level a second time for points after the solver had already done
  so. Letting the solver finish its winning layer, keep the best points, and stop at a deadline cut the time per
  candidate by 25 to 35 % and removed the budget overruns.
- **The special test holds on composed levels:** 77 to 100 % of feature levels pass it. Three new rules made the
  difference: a rainbow's combo must cut at least 2 bubbles loose (pass rate on Easy 45 to 79 %); pegs need a layout
  chosen so the best first shots bounce off them (accepted on Easy 5 to 38 %); row breakers need full-width rows of 4
  or more. Row breakers on Hard and Expert stay costly (8 to 22 % accepted, up to 25 s each), because the shortest
  solution rarely needs them: fine for the campaign build, not for play time.
- **Tutorial levels** fit on the first screen, hold one special, skip the greedy check, and the solution sets the
  special off within its first 3 shots with its biggest shot (or at least 30 % of the points).
- **Bombs stay weak:** the greedy player's first shot sets one off in about half the levels, and bombs earn only 4 to
  12 % of the points, since they pop but drop little.
- **Endless in a web worker:** the light pipeline (8 casual games) takes about 0.5 s per accepted level on Easy and
  4.8 s on Master on one desktop core; with 3 workers, 93 % of Master levels pass every check within 4 s. Phones are
  likely 3 to 5 times slower: generate the next level while the current one is played, and fall back step by step
  (all checks for 60 % of the budget, then no specials, then the best rejected candidate). Light judging gives a little
  more generous stars and shot limits than the full one (3-star line 2 to 8 % lower).
- **Zen and Rush segments** need no solver: compose plus the budget cap costs a few ms per segment. The engine's
  `prepend()` must keep special bubbles, not only colours.
- **Keep seed streams apart:** two passes that drew from the same derived seed gave correlated choices.

## Research round 3: the campaign pipeline (2026-12-18)

Compose, structure, judge and assemble put together for the main tiers, measured on 300 seeds per tier against the old
generator, and as an assembled 40-level campaign.

| | old generator | new pipeline |
|---|---|---|
| candidates accepted, Easy / Expert / Master | 48 / 16 / 27 % | 79 / 40 / 50 % |
| seconds per accepted level, Easy / Master | 0.3 / 5.3 | 0.24 / 2.0 |
| greedy == par, Easy / Medium / Hard and up | 78 / 59 / 47-11 % | 69 / 47 / 0 % |
| levels where one group clears 75 % or more, Easy / Master | 56 / 24 % | 0 / 1 % |
| casual win on Master | 30 % | 91 % |
| campaign: levels with a first-screen near-twin | 23 of 40 | 6 of 40 |
| campaign: shapes exactly mirrored | 36 of 40 | 1 of 40 |
| bubbles in the edge columns (even spread about 0.19) | 0.08 | 0.18 |

What had to be decided or fixed on the way:

- **Anchor ceilings are one ceiling style** among the composer's (10 % of levels on Easy up to 38 % on Master), not
  every level: they would erase the hooked, split and motif ceilings, and a gapped ceiling leaves them nothing to hold.
  The composer builds a full ceiling and the structure pass converts it, since anchors need the final colours.
- **Order of the structure pass:** anchor ceiling, then braces, then keystones and decoys, then the budget. Braces must
  come after the anchors: turning the ceiling row into a beam held by 2 or 3 anchors creates new necks.
- **Chains must not become one-shot keystones.** Chains are coloured in short runs of alternating colours, and a bubble
  holding more than the tier allows gets a brace (a second run of up to 7 bubbles to something it does not hold).
  A level whose worst neck is still over the limit is rejected (`neck`; about 1 % with braces, 14 % on Master without).
- **The budget must never recolour a bubble into the colour of a neighbouring anchor or keystone:** before that rule it
  grew an anchor into a group that cleared 91 % of the board. Designed keystones are exempt from the budget; chains are
  not.
- **Tiers by a par window, not a minimum** (3-7, 5-9, 7-11, 10-15, 13-24), 4 colours on Hard and 5 on Expert, and the
  skill band: Hard and Expert stopped overlapping (chance that a Hard level is as hard as an Expert one 0.24 to 0.05).
- **Star rates checked on separate games come out lower than the ones they were tuned on** (aimed 0.6 / 0.5 / 0.4, got
  0.50 / 0.39 / 0.39): tune on one set of casual games and check on another. Final targets 0.7 / 0.6 / 0.45 / 0.35 /
  0.3 per tier, with floors 0.62 to 0.58 of the reference score, gave 0.56 / 0.53 / 0.47 / 0.38 / 0.32.
- **Run the greedy player before the solver:** par is never more than greedy's shots, so a level greedy finishes under
  the tier's least par is rejected without a solve, and the solve can stop early.
- **Still open:** motif variety (18 of 37 motifs in a 40-level campaign); shelves in tall levels coloured in fine
  patches look like confetti; Medium and Hard still touch.

## The design (decided 2026-12-18)

- **Pipeline per candidate:** compose (motifs, shapes, ceiling style, symmetry, colours per part) -> structure pass
  (anchor ceiling, braces, keystones and decoys on Hard and up, budget cap, neck check) -> special bubbles (placement
  rules, greedy first-shot check from Medium up) -> greedy player -> solve (finishing the winning layer for points) ->
  unused specials back to colours and solve again -> judge (acceptance rules, skill band, shot limit, stars per level).
- **Campaign build:** a pool of accepted candidates per slot, assembled in order for variety (fingerprint, motif and
  shape caps, a showcase level every 5th), then each chosen level solved again with the wide beam and judged in full.
- **The level stores** `par`, `shots`, `points` (the best known score), `stars: [two, three]` and the solution.
- **Endless** runs the light pipeline in a worker with a time budget and falls back step by step; **Zen and Rush**
  compose segments without the solver.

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
