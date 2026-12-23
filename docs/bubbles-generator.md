# Bubbles: how the level generator should work, and what went wrong before

The generator (`web/src/bubbles/core/`: `generator.js` runs one candidate through `compose.js` and `stamps.js`,
`structure.js`, `specials.js` and `mass.js`, `solver.js` and `judge.js`, with the numbers per tier in `tiers.js` and the
feature chapters in `features.js`; `tools/bubbles/build-levels.mjs` with `pool.mjs`, `assemble.mjs` and
`fingerprint.mjs` for the campaign) makes every level of the campaign, Endless (`endless-gen.js`), and the segments of
Zen and Rush (`arcade.js`). This document keeps what was measured about it, so a later change does not bring an old
problem back. Read it before changing the generator, the judge, the solver's objective or the star lines, and
**measure** a change with the checks below before and after (a change that only looks right often moves nothing; see
"Lessons"). Rounds 1 to 3 below were research on prototypes; "In the game" is what the shipped generator measures.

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
- **The level stores** `par`, `shots`, `points` (the best known score), `stars: [one, two, three]` and the solution.
- **One star is the pass mark (decided 2026-12-18):** a board cleared below it is a lost level. The line is what 90 %
  of the casual player's won games reach, at most 75 % of the two-star line. Measured on the shipped campaign with
  other seeds: the casual player still wins 95 to 98 % (falls short on points 0 to 2 %, runs out of shots 1 to 4 %).
  A cap of 60 % never decided anything; 85 % made 2 to 4 % fall short but crowded the one- and two-star marks on the
  meter.
- **Endless** runs the light pipeline in a worker with a time budget and falls back step by step; **Zen and Rush**
  compose segments without the solver. Its Options say which specials may come (`lightCandidate` in `endless-gen.js`):
  - "Surprise me" with some switched off is `allow`: the special is drawn by chance as ever, from these alone, and bombs
    and the stones of ordinary boards come only when they are among them. With nothing off no `allow` is given, and the
    same seed makes the same level as without Options.
  - "Only my pick" is `pick`: every level has one of these, drawn evenly; bombs come on top of it in every other level (in
    every one when they are the only pick), stones only when picked. An empty pick makes plain bubbles.
  - Both hold in every phase of the fallback: a level that runs out of time never has a special that was switched off.

## In the game (2026-12-18)

The round-3 prototypes ported into `core/` as the design says, and the campaign built with
`node tools/bubbles/build-levels.mjs --fresh`: 58 levels in 80 s on 20 cores (the pool of 290 accepted candidates 57 s,
finishing 24 s; 3 of the first 58 chosen levels failed the full judge on the skill band and were replaced in one more
round). What came up on the way:

- **The composer puts stones everywhere:** stone chains, the stones in some motifs' hooks and anchor ceilings gave the
  basics and the blast chapter stones before the stones' chapter (the first level with a stone shows its card). The
  composer now takes `stones: false` (no stone chains, no anchor ceiling, a motif's stones become chain): the basics use
  it; every chapter from the stones' on keeps stones as part of the look.
- **The round-3 judge stops at the first failed rule and then gives no stars**, so Endless's fallback "keep the best
  rejected candidate" had nothing to keep. The candidate takes `collect: true` (judge every rule, solve without the par
  window); Endless uses it once the budget is 60 % gone, and for its last plain fallback.
- **Special bubbles must not replace designed keystones and anchors** (a blast on an anchor turns the anchor ceiling
  into something else): placeSpecials gets the structure pass's `keys` and leaves them alone.
- **A repeatable build:** workers finish in any order, so the pool of a kind is the first `need` accepted candidates by
  seed (every seed sent out is finished), not whatever came back first; the same command gives the same campaign.
- **Zen boards with special bubbles** saved their cells as numbers (`'8'`, `'10'`); `boardRows` and `restoreBoard` now
  use the level letters, and `prepend()` keeps special bubbles.

Candidates (`node tools/bubbles/measure.mjs --n 100`, plain, light judge, one core per candidate):

| | Easy | Medium | Hard | Expert | Master |
|---|---|---|---|---|---|
| accepted | 82 % | 61 % | 37 % | 51 % | 58 % |
| ms per candidate (mostly the solve) | 428 | 463 | 637 | 1084 | 1608 |
| par (p10 to p90) | 4.5 (3-6) | 6.5 (5-8) | 8.3 (7-10) | 12.0 (10-14) | 15.8 (13-19) |
| greedy gap 0 / 1 / 2+ | 60 / 38 / 2 % | 54 / 34 / 11 % | 0 / 41 / 59 % | 0 / 31 / 69 % | 0 / 0 / 100 % |
| drop share, tail | 0.42, 0.19 | 0.46, 0.16 | 0.52, 0.24 | 0.53, 0.21 | 0.55, 0.20 |
| largest one-group clear (0.75 or more) | 0.45 (0) | 0.37 (2) | 0.33 (0) | 0.30 (0) | 0.27 (0) |
| top reasons to reject | skill band, few drops | par low, skill band | self-solving, par low | par low, self-solving | par low, self-solving |

Row breakers (`--feature breaker --n 60`): accepted 47 / 15 / 17 / 25 % on Easy to Expert, 1.2 to 5.9 s per accepted
level on one core; the main reason is still "pruned breaker" (the shortest solution does not need it).

The shipped campaign (`node tools/bubbles/measure.mjs --levels`; casual games on other seeds than the judge's):

| | Easy | Medium | Hard | Expert | Master |
|---|---|---|---|---|---|
| levels | 13 | 14 | 13 | 13 | 5 |
| par, shots - par | 4.5, 4.7 | 6.1, 5.7 | 7.9, 6.9 | 10.2, 10.6 | 15.6, 13.6 |
| greedy gap 0 / 1 / 2+ | 77 / 15 / 8 % | 7 / 57 / 36 % | 0 / 54 / 46 % | 0 / 0 / 100 % | 0 / 0 / 100 % |
| casual win, 3 stars, 2 stars | 0.99, 0.64, 0.92 | 0.98, 0.49, 0.87 | 0.99, 0.38, 0.87 | 0.98, 0.37, 0.85 | 0.96, 0.33, 0.85 |

Feature levels: the special test passes in 40 of 40, the special's shots earn 0.51 of the solution's points. Look: no
twins (fingerprint under 0.12), 4 look-alike neighbours, 3 levels with a first-screen overlap above 0.8, edge-column
share 0.20, 6 of 58 shapes exactly mirrored, 18 motifs used at most twice each.

Endless (`--endless --n 12`, one core; the game runs up to 4 workers): every level passed every check; time to a level
p50 / p90: Easy 0.16 / 0.39 s, Medium 0.26 / 0.48 s, Hard 1.2 / 1.7 s, Expert 1.5 / 3.6 s, Master 1.0 / 3.1 s (max
6.5 s). Zen and Rush segments (`--segments`): 91 to 94 % of seeds usable, 0.5 to 1.4 ms per try (p90 under 8 ms).

Still open:

- **Expert levels sit at the bottom of their par window:** the shipped Expert levels have par 10 or 11 (window 10 to
  15), while accepted Expert candidates average 12. The wide beam is not the cause (it changed the par of 1 of 13);
  the assembly is: it takes the best quality first, and the levels at the window's floor seem to score higher (not
  measured yet; likely a bigger biggest shot on fewer bubbles). Hard and Expert touch at par 10 and 11; widen the gap by preferring
  higher par on Expert in the assembly or by raising the window's floor, and measure.
- Row breakers on Medium and Hard are still rarely needed by the solution (15 to 17 % accepted).

## Several specials in a level (2026-12-18)

The owner wants levels like Crates': 0 to 3 specials, the power meter on or off, the normal goal or the fireflies,
freely combined, and each special in amounts that suit it (blasts in big chains, ice and glass in numbers, clouds never
side by side). What changed:

- **API.** `candidate(tier, seed, { specials: ['blast', 'ice'], goal: 'fireflies', powers: true })`: the first kind is
  the main one (PROFILE's main count, sometimes its heavy count), the others get their side count; pegs and bomb may be
  in the list; the fireflies and the meter are not one of the three. `counts` overrides a count, `heavy: true / false`
  forces or forbids the heavy style. A kind whose count is given is never heavy by chance (only with `heavy: true`).
  The old `feature`, `count`, `mix` (count 1) and `bomb` translate to the list (`levelSpecials`), so Endless, Zen,
  Rush and the campaign build call it as before. Endless and the dailies pass `heavy: false`, the campaign build
  (`optsOf`) `heavy: false` unless a chapter's spec says `heavy`.
- **A profile per special** (`features.js PROFILE`, which replaces COUNT; COUNT is now its main column): main and side
  counts per tier, a heavy variant for stones, blasts, ice and glass (chance 0 to 45 % per tier), `keep` (the share of
  the asked count that must survive the prune) and `use` (the share the solution must set off once there are 3 or
  more). Ice and glass are counted in cells, in clusters (ice 1-3, heavy 2-4) and panes (1-2) that never touch another
  one (an ice cluster melts at once, so two touching would be one). Blasts come in chains of up to 4; a heavy level has
  several (all rings together at most 75 % of the board) and a 1.2 times bigger board (heavy blast levels fell under
  the tier's par window). Paint, keys, bombs, breakers and turning breakers stay at 1 or 2.
- **Rules between kinds** (`specials.js PLACE noTouch`): a cloud never touches a cloud, lock or countdown; a lock never
  touches a cloud or lock; countdowns, chameleons, turning breakers and paint buckets never touch their own kind (paint
  splashes never overlap); a turning breaker never touches a row breaker. A rule holds both ways whichever kind lists
  it (`mayNotTouch`). Specials already on the board count for the spacing. `ruleBreaks(rows)` checks the rules and the
  patch sizes (`MAX_PATCH`: ice cluster 3, heavy 4; glass pane 2; blast chain 4) on what `candidate()` returns; a level that
  breaks one is rejected ('rule'; none in about 15 000 candidates measured) and a test runs placement and candidates
  over a spread of combos against it.
- **Placement order:** the fireflies, keys and clouds first (they need a mass of their own), then the list's order
  (main first), the bomb last. Each kind draws from a random stream of its own, so adding a kind does not move the
  others' draws (the board still changes: a longer list makes it bigger, MULTI_SIZE, and an earlier kind takes spots). A blast chain grows only on cells not beside another chain's blast (chains used to merge into 5 to 7). Grown
  ice and glass cells keep the depth limits, and the cells greedy's first shot would melt or tint go back (the first
  cell of a cluster was the only one checked). A rainbow with no spot (greedy shoots each one first) may go a row
  deeper. The greedy check now
  also refuses a spot whose ice greedy's first shot melts or whose glass it tints. For a kind a level holds many of
  (blast, ice, glass) greedy's first shot may set off up to a third of them.
- **The prune.** It now also turns back ice never melted, glass never tinted and paint never splashed. Three things
  keep it from throwing levels away: a prunable kind asked for once or twice is placed once more (the prune keeps the
  one the solution uses); a kind the prune takes away entirely is placed again beside where the first solution's shots
  land or pop (`hints()`; the solve after the prune runs anyway), and a second prune takes what of it the next solution
  left. Every round prunes every kind again on the newest solution (up to 3 rounds; a kind gone entirely is placed
  again in all but the last). The main special of a level that asks for 4 or more keeps its `keep` share: its patches
  (chains, clusters, panes) the solution never touches go, lone ones and the smallest first (`keepPatches`), while
  that share stays. Chameleons the solution never pops are pruned too (to their colour). The special tests then reject
  a level whose kept solution leaves any prunable special idle ('X idle'), except a heavy main special's share.
  Placing a heavy level's pruned ones again beside the shots was tried too: slower, not more levels (reverted).
- **The tests:** the main special passes its full test as before, plus its `use` share (blast and ice 0.5, glass 0.4:
  glass needs a coloured pop beside it, ice any pop); every other kind of the list is set off at least once.

Measured with `measure.mjs --n 30` per tier (seeds 1-30, light judge; seconds per accepted level on one core):

| specials | Easy | Medium | Hard | Expert | Master |
|---|---|---|---|---|---|
| blast alone, before | 13 % 3.7 s | 13 % 4.8 s | 10 % 6.4 s | 37 % 2.8 s | 30 % 4.8 s |
| blast | 30 % 2.3 s | 20 % 3.4 s | 20 % 3.9 s | 33 % 3.6 s | 30 % 5.3 s |
| ice alone, before | 60 % 1.1 s | 13 % 4.1 s | 20 % 3.3 s | 27 % 3.7 s | 20 % 7.3 s |
| ice | 57 % 1.2 s | 40 % 1.4 s | 20 % 3.1 s | 27 % 4.0 s | 50 % 2.9 s |
| glass alone, before | 60 % 1.1 s | 17 % 3.0 s | 17 % 3.8 s | 20 % 5.0 s | 20 % 7.8 s |
| glass | 63 % 1.1 s | 27 % 2.4 s | 27 % 2.8 s | 37 % 3.4 s | 47 % 3.3 s |
| stone | 80 % 0.7 s | 53 % 0.6 s | 17 % 3.0 s | 50 % 2.3 s | 50 % 2.9 s |
| breaker | 63 % 1.2 s | 20 % 3.9 s | 20 % 4.7 s | 47 % 3.2 s | 23 % 8.0 s |
| wild | 43 % 1.1 s | 27 % 1.4 s | 20 % 3.0 s | 30 % 2.6 s | 33 % 4.6 s |
| pegs | 37 % 1.8 s | 30 % 1.6 s | 40 % 1.9 s | 40 % 2.9 s | 53 % 3.1 s |
| bomb | 43 % 1.9 s | 50 % 1.4 s | 27 % 2.7 s | 33 % 3.2 s | 33 % 4.3 s |
| cloud | 50 % 1.3 s | 60 % 1.0 s | 37 % 1.7 s | 67 % 2.0 s | 47 % 3.9 s |
| turn | 53 % 1.7 s | 37 % 2.1 s | 30 % 2.6 s | 27 % 5.8 s | 33 % 5.7 s |
| countdown | 83 % 0.8 s | 37 % 1.4 s | 17 % 3.8 s | 17 % 5.7 s | 37 % 3.9 s |
| chameleon | 57 % 1.1 s | 23 % 2.2 s | 20 % 2.9 s | 30 % 3.3 s | 53 % 2.7 s |
| paint | 20 % 4.3 s | 43 % 2.3 s | 17 % 6.8 s | 27 % 7.2 s | 33 % 8.4 s |
| key | 67 % 0.9 s | 50 % 0.9 s | 20 % 2.7 s | 37 % 2.6 s | 53 % 2.5 s |
| fireflies | 80 % 0.9 s | 50 % 1.5 s | 27 % 2.6 s | 53 % 2.6 s | 57 % 3.9 s |
| blast, heavy | 40 % 2.3 s | 30 % 1.9 s | 13 % 4.8 s | 33 % 3.2 s | 23 % 5.8 s |
| ice, heavy | 63 % 1.0 s | 33 % 1.6 s | 13 % 4.8 s | 23 % 4.6 s | 53 % 2.8 s |
| glass, heavy | 60 % 1.1 s | 40 % 1.3 s | 20 % 3.2 s | 20 % 5.5 s | 30 % 5.5 s |
| ice heavy + glass | 60 % 1.3 s | 43 % 1.9 s | 17 % 6.3 s | 30 % 5.8 s | 40 % 6.8 s |
| blast + ice | 20 % 3.7 s | 13 % 5.6 s | 20 % 4.2 s | 23 % 6.0 s | 33 % 7.3 s |
| blast + ice + fireflies | 33 % 3.0 s | 23 % 5.3 s | 10 % 14.2 s | 27 % 8.5 s | 30 % 12.0 s |
| cloud + chameleon | 40 % 1.6 s | 33 % 1.8 s | 33 % 1.9 s | 60 % 2.3 s | 37 % 5.0 s |
| ice + glass + blast, powers | 23 % 3.1 s | 30 % 3.0 s | 17 % 5.2 s | 17 % 11.5 s | 20 % 12.5 s |
| rainbow + countdown + bomb | 33 % 2.2 s | 13 % 3.7 s | 17 % 4.1 s | 13 % 8.4 s | 10 % 16.6 s |
| key + cloud + fireflies | 20 % 3.2 s | 3 % 13.5 s | 10 % 7.0 s | 23 % 5.4 s | 40 % 3.3 s |
| paint + glass | 27 % 3.6 s | 33 % 3.2 s | 27 % 4.6 s | 30 % 6.3 s | 40 % 7.6 s |
| turning breaker + stone + ice | 47 % 1.6 s | 33 % 2.3 s | 27 % 2.5 s | 20 % 8.0 s | 33 % 6.5 s |

("before": the same seeds with the code of that morning, `--feature`.) How many survive in accepted levels, Easy to
Master: heavy blast 2.3 / 3.9 / 6.5 / 6.7 / 8.0 (up to 10), the solution setting off 0.69 to 1.0 of them; heavy ice
4.9 / 7.0 / 11.3 / 12.6 / 14.2 cells (up to 19), 0.70 to 0.92 melted; heavy glass 3.5 / 4.8 / 6.8 / 9.5 / 9.7 (up to
14), 0.62 to 0.83 tinted. In combos the side specials survive at 1 to 3 each.

What each step bought, on these 27 settings: placing a prunable kind once more and placing a pruned-away kind again
beside the solution's shots raised e.g. turn Easy 20 to 53 %, Master 10 to 33 %; paint + glass Hard 3 to 27 %; ice +
glass + blast Hard 3 to 17 %; blast Easy 10 to 30 % (first run of the new code against the last). Relaxed spots for
clouds, keys and rainbows (kept: they cost nothing) and more tries against the greedy check moved nothing: rainbows near the surface are
greedy's first shot (in 13 of 14 tier-3 seeds without a spot the greedy check refused every one), and clouds and keys
lack masses a cheap group cuts loose. Endless (`--endless --n 10`, one core) p50 / p90: Easy 0.18 / 0.45 s, Medium
0.46 / 0.76 s, Hard 1.9 / 2.7 s, Expert 1.8 / 2.7 s, Master 1.6 / 6.1 s (the code before, same run: 0.16 / 0.44, 0.38 /
0.55, 2.0 / 4.3, 1.6 / 3.1, 1.5 / 4.6 s). Zen and Rush segments unchanged (91 to 94 % usable).

Still weak (n = 30 per cell, so about plus or minus 8 points):

- **Slow combos** (over 10 s per accepted level on one core): blast + ice + fireflies on Hard and Master, three
  specials on Expert and Master (ice + glass + blast, rainbow + countdown + bomb), key + cloud + fireflies on Medium
  (1 of 30). Their rejects are mostly "par low" (the specials make the board easier than the tier) and "no spot".
- **Paint** is rarely needed by the shortest solution (pruned in 10 to 18 of 30 before the re-placement; 17 to 43 %
  accepted now).
- **Rainbows** next to the surface are what greedy shoots first: "no spot" in a third of Medium candidates.
- **"Par low"** is the main reject from Expert up for most settings, more than for plain levels: a bigger board for
  levels with two or three specials (as for heavy blasts) is the next thing to try.
- Endless, the daily levels and the campaign still ask for one special per level (Endless and the dailies now get the
  new counts and placement rules); mixing specials there is not done yet.

### Review round 2 (2026-12-18)

A reviewer found: Endless got the heavy placement style with normal counts (an explicit count drew heavy by chance);
a turning breaker beside a row breaker (the rule was listed on one side only); blast chains merging into chains of 5
to 7; kinds left unused after the second prune; grown ice and glass cells skipping the depth and greedy checks;
heavy main specials never pruned (a third unused). All fixed as described above. Also new: a bigger board for each
special past the first (`features.js MULTI_SIZE`: Medium +6 %, Hard +10 %, Expert and Master +12 % per extra special,
stones and pegs not counted, fireflies not counted: their board is big already), keys and clouds placed first, a
kind pruned away placed again in later rounds too.

Measured with the same settings (`measure.mjs --n 30`, seconds per accepted level on one core):

| specials | Easy | Medium | Hard | Expert | Master |
|---|---|---|---|---|---|
| stone | 80 % 1.0 s | 53 % 0.8 s | 23 % 2.3 s | 47 % 2.4 s | 47 % 3.3 s |
| blast | 37 % 2.2 s | 27 % 3.5 s | 17 % 5.0 s | 17 % 9.2 s | 40 % 6.1 s |
| breaker | 60 % 1.5 s | 27 % 3.5 s | 20 % 5.1 s | 33 % 4.6 s | 27 % 7.7 s |
| wild | 40 % 1.4 s | 30 % 2.0 s | 17 % 3.8 s | 23 % 4.1 s | 20 % 8.0 s |
| pegs | 37 % 2.3 s | 30 % 1.8 s | 40 % 2.0 s | 40 % 3.1 s | 53 % 3.2 s |
| bomb | 47 % 2.3 s | 53 % 1.5 s | 20 % 4.3 s | 43 % 2.5 s | 40 % 4.2 s |
| cloud | 47 % 1.6 s | 60 % 1.2 s | 37 % 1.8 s | 43 % 3.0 s | 63 % 3.0 s |
| turn | 50 % 2.0 s | 47 % 1.8 s | 23 % 3.7 s | 33 % 5.2 s | 37 % 5.8 s |
| countdown | 87 % 0.9 s | 37 % 1.7 s | 10 % 6.9 s | 30 % 3.4 s | 40 % 4.0 s |
| chameleon | 80 % 1.2 s | 43 % 2.4 s | 23 % 4.4 s | 43 % 4.4 s | 47 % 5.4 s |
| ice | 60 % 1.4 s | 33 % 2.1 s | 37 % 2.4 s | 37 % 4.1 s | 43 % 5.3 s |
| glass | 83 % 1.1 s | 43 % 1.8 s | 40 % 2.7 s | 30 % 5.9 s | 33 % 7.0 s |
| paint | 40 % 2.5 s | 43 % 2.8 s | 23 % 5.8 s | 27 % 8.2 s | 37 % 8.5 s |
| key | 57 % 1.1 s | 57 % 1.1 s | 10 % 5.2 s | 37 % 2.6 s | 47 % 2.7 s |
| fireflies | 77 % 1.1 s | 40 % 1.9 s | 23 % 3.0 s | 50 % 3.0 s | 53 % 4.2 s |
| blast, heavy | 40 % 2.5 s | 33 % 2.1 s | 10 % 9.2 s | 20 % 7.4 s | 33 % 6.5 s |
| ice, heavy | 70 % 1.1 s | 40 % 1.9 s | 40 % 2.3 s | 43 % 3.4 s | 53 % 5.0 s |
| glass, heavy | 47 % 1.8 s | 33 % 2.2 s | 23 % 4.6 s | 30 % 5.4 s | 30 % 8.4 s |
| ice heavy + glass | 60 % 1.6 s | 40 % 2.1 s | 20 % 6.1 s | 23 % 10.8 s | 43 % 7.7 s |
| blast + ice | 33 % 2.6 s | 27 % 4.1 s | 27 % 4.4 s | 33 % 7.3 s | 40 % 8.1 s |
| blast + ice + fireflies | 37 % 3.4 s | 17 % 9.4 s | 10 % 12.0 s | 17 % 15.1 s | 23 % 16.8 s |
| cloud + chameleon | 43 % 2.2 s | 43 % 2.3 s | 23 % 4.7 s | 30 % 7.0 s | 63 % 4.5 s |
| ice + glass + blast, powers | 13 % 6.7 s | 40 % 3.5 s | 7 % 18.5 s | 30 % 8.4 s | 30 % 9.7 s |
| rainbow + countdown + bomb | 30 % 2.7 s | 30 % 2.8 s | 13 % 6.7 s | 7 % 28.3 s | 33 % 8.0 s |
| key + cloud + fireflies | 17 % 3.7 s | 10 % 6.2 s | 13 % 6.0 s | 27 % 5.0 s | 67 % 3.6 s |
| paint + glass | 33 % 3.2 s | 43 % 2.9 s | 20 % 7.8 s | 30 % 9.9 s | 37 % 10.5 s |
| turning breaker + stone + ice | 37 % 2.7 s | 37 % 2.2 s | 33 % 3.8 s | 23 % 8.3 s | 37 % 6.7 s |

(n = 30: one level is 3 points; a cell under 15 % is 1 to 4 levels, so a cell's seconds per level swing by a factor of
two between runs.) Heavy levels now use most of what they keep: the solution sets off 0.92 to 1.0 of the blasts
(2.3 / 3.3 / 4.7 / 5.5 / 7.0 left, Easy to Master), 0.88 to 1.0 of the ice (4.5 / 5.3 / 8.1 / 10.1 / 10.9 cells),
0.80 to 0.96 of the glass (3.5 / 4.0 / 4.4 / 6.4 / 6.7 cells).

**Which specials go together** (`features.js AVOID_TOGETHER`, `AVOID_IN_THREE`, `AVOID_WITH_FIREFLIES`,
`goTogether(list, tier, goal)`): all 91 pairs of the 14 kinds were measured on Medium to Master (n = 20, the
borderline ones again at n = 30), and 36 random triples of the pairs that passed on Hard to Master (n = 20). A combo
fails at a tier under 10 % accepted or over 12 s per accepted level. Paint fails with blasts, breakers and rainbows at
every tier and with pegs, turning breakers, countdowns, ice and glass at one or two (its bucket is rarely what the
shortest solution needs, and beside a special that clears or recolours the prune takes it); then blast + pegs
(Medium), blast + rainbow, rainbow + turning breaker, countdown + ice, breaker + turning breaker (Expert), breaker +
bomb and breaker + pegs (Master), stone + pegs (Medium). 26 of the 36 triples passed at every tier; rainbow + bomb with
any third failed on Expert ("par low"). With the fireflies, blast + ice fails from Hard up and ice + glass on Expert.
`candidate()` does not refuse these: the list is for choosing a campaign's combos.

Endless (`--endless`, one core, now `heavy: false`) p50 / p90 / max: Easy 0.17 / 0.45 / 0.56 s, Medium 0.38 / 0.99 /
1.8 s, Hard 1.3 / 4.2 / 6.0 s (n = 20, 95 % exact), Expert 1.2 / 3.3 / 3.8 s, Master 2.0 / 3.5 / 5.1 s (the code before
the change: Hard 2.0 / 4.3, Expert 1.6 / 3.1, Master 1.5 / 4.6 / 5.9 s).

Still weak: blast + ice + fireflies (listed), single cells of three-special combos on Hard and Expert (ice + glass +
blast Hard, 2 of 30), heavy blasts and single blasts on Hard and Expert (10 to 20 %, 7 to 9 s), clouds and keys with
the fireflies ("no spot": a fireflies board has few masses a cheap group cuts loose).

### Review round 3 (2026-12-19)

A second reviewer replayed every accepted level's stored solution with `shoot()`:

- **Pegs levels whose solution did not win** (4 of 28 pegs levels, 3 of 13 pegs + bomb + ice; older than the special
  work). `landings()` aimed at the middle of the longest run of sampled angles that land on a cell; for a run of even
  length that is between two samples, an angle never traced, and off a peg it can land elsewhere. It now takes a
  sampled angle (`engine.js`). Safety net: `candidate()` replays the kept solution and rejects 'replay' unless it
  clears the board in exactly par shots (it never fired in about 2 300 candidates after the fix). Endless and the
  dailies have no pegs, so they could not have shipped such a level; the shipped campaign passes its replay test.
- **keepPatches** counted every cell of the kind as left, also cells of touched patches the prune removes; it counts
  the survivors now. The prune's `many` and the tests' exemption use one threshold (asked >= PRUNE_SPARE).
- **Heavy levels stay heavy:** at least the tier's normal most + 1 of the main special survive ('not heavy' else; the
  heavy draw itself starts there, so heavy blasts on Easy and Medium now ask 3-4 and 4-6), and the solution sets off
  at least `HEAVY_USE` (0.75) of them. Measured: 0.67 instead accepted the same.
- **Rare kinds do not double:** a kind asked once or twice gets a spare; when more than asked survive, the ones set
  off by the solution's lowest-scoring shots turn back into colours and the board is solved again. When the new
  solution leaves a special idle, the level stays as it was (rejecting those cost a third of the two-special levels),
  and Endless skips the step when its deadline is near. Survivors over the asked count (checked levels, asked 1-2):
  side blast 7 of 34, rainbow 3 of 26, turning breaker 3 of 60, glass 3 of 59; breaker, paint, chameleon, ice 0.
- **Specials of different kinds apart:** a cloud never touches a blast (blown up before it holds anything) or a key;
  every placer's spots closer than 2 cells to a special of another kind score 0.35 of their score (`PLACE.spread`),
  and grown ice and glass cells never touch another kind. Accepted on 3 three-special combos, 30 seeds x 5 tiers: 381
  with the spread, 384 without (the same). In 589 checked levels: blast beside cloud 0 (was 13 of the blast + ice +
  cloud levels), cloud beside key 0 (was 7 of 17), blast beside ice 6 (all in ice + glass + blast).
- **Heavy blast chains apart:** a heavy level's next chain scores 0.3 when closer than 5 cells to a blast placed.
- MULTI_SIZE still counts a bomb: without it, 3 bomb combos accepted 103 of 450 candidates instead of 121 ("par low").
- `ruleBreaks(rows, cols, style)`: an ice cluster may have 4 cells only in a heavy level (3 else); the re-placement
  after a prune draws a new seed per round.

The reviewer's check (replay, rules with the level's style, every prunable special used) over 30 settings (every
single kind, heavy blast / ice / glass, ice heavy + glass, 6 three-special combos, 3 fireflies combos, 12 seeds x 5
tiers): 589 accepted, 0 replay failures, 0 rule breaks, 0 unused specials. Heavy levels: blasts 3.3 / 4.5 / 4.5 / 5.5
/ 7.0 left (Easy to Master), 0.94 to 1.0 set off; ice 4.8 / 7.3 / 9.3 / 10.7 / 13.8 cells, 0.96 to 1.0; glass 3.6 /
4.2 / 5.8 / 7.3 / 7.8, 0.90 to 1.0.

Measured with the same settings (`measure.mjs --n 30`, seconds per accepted level on one core):

| specials | Easy | Medium | Hard | Expert | Master |
|---|---|---|---|---|---|
| stone | 80 % 0.7 s | 50 % 0.7 s | 27 % 1.9 s | 50 % 2.3 s | 47 % 3.1 s |
| blast | 27 % 3.2 s | 30 % 3.0 s | 20 % 4.5 s | 20 % 8.2 s | 37 % 6.0 s |
| breaker | 53 % 1.7 s | 27 % 3.4 s | 17 % 5.9 s | 27 % 6.3 s | 27 % 7.6 s |
| rainbow | 43 % 1.3 s | 27 % 2.3 s | 17 % 3.9 s | 27 % 4.3 s | 20 % 8.4 s |
| pegs | 37 % 2.1 s | 30 % 1.7 s | 40 % 1.8 s | 47 % 2.6 s | 53 % 3.1 s |
| bomb | 47 % 1.9 s | 43 % 1.8 s | 20 % 4.3 s | 40 % 2.7 s | 40 % 3.9 s |
| cloud | 47 % 1.4 s | 57 % 1.1 s | 37 % 1.7 s | 50 % 2.6 s | 63 % 3.0 s |
| turning breaker | 57 % 1.8 s | 43 % 2.0 s | 23 % 4.0 s | 33 % 5.1 s | 40 % 5.5 s |
| countdown | 87 % 0.8 s | 37 % 1.6 s | 10 % 6.5 s | 30 % 3.4 s | 33 % 4.5 s |
| chameleon | 77 % 1.3 s | 47 % 2.6 s | 27 % 4.1 s | 37 % 6.3 s | 47 % 5.5 s |
| ice | 60 % 1.4 s | 30 % 2.3 s | 30 % 3.0 s | 33 % 4.5 s | 37 % 5.1 s |
| glass | 77 % 1.2 s | 40 % 1.9 s | 27 % 4.2 s | 30 % 6.0 s | 40 % 5.9 s |
| paint | 40 % 2.5 s | 50 % 2.5 s | 23 % 5.8 s | 33 % 5.7 s | 33 % 8.9 s |
| key | 57 % 1.1 s | 57 % 1.6 s | 10 % 7.9 s | 37 % 2.7 s | 50 % 2.7 s |
| fireflies | 83 % 1.0 s | 40 % 1.9 s | 27 % 2.9 s | 40 % 3.8 s | 57 % 3.7 s |
| blast, heavy | 30 % 2.7 s | 27 % 2.3 s | 13 % 6.6 s | 13 % 10.5 s | 23 % 9.4 s |
| ice, heavy | 57 % 1.3 s | 13 % 4.3 s | 23 % 3.5 s | 33 % 4.6 s | 27 % 8.2 s |
| glass, heavy | 40 % 2.0 s | 20 % 3.1 s | 13 % 7.8 s | 13 % 12.0 s | 13 % 18.0 s |
| ice heavy + glass | 57 % 1.7 s | 23 % 3.6 s | 13 % 8.4 s | 10 % 20.7 s | 23 % 15.3 s |
| blast + ice | 27 % 3.6 s | 30 % 3.6 s | 23 % 5.3 s | 27 % 9.0 s | 27 % 12.7 s |
| blast + ice + fireflies | 47 % 2.9 s | 17 % 9.3 s | 10 % 17.5 s | 10 % 23.3 s | 27 % 12.7 s |
| cloud + chameleon | 40 % 2.5 s | 47 % 2.4 s | 17 % 7.5 s | 43 % 5.3 s | 60 % 5.3 s |
| ice + glass + blast, powers | 13 % 8.2 s | 27 % 5.5 s | 10 % 15.1 s | 23 % 10.8 s | 20 % 16.7 s |
| rainbow + countdown + bomb | 27 % 2.8 s | 27 % 3.3 s | 17 % 5.5 s | 7 % 31.3 s | 33 % 8.1 s |
| key + cloud + fireflies | 17 % 3.7 s | 10 % 5.3 s | 17 % 4.5 s | 30 % 4.3 s | 63 % 3.5 s |
| paint + glass | 33 % 3.6 s | 53 % 2.7 s | 17 % 9.8 s | 20 % 14.0 s | 33 % 11.2 s |
| turning breaker + stone + ice | 40 % 2.5 s | 37 % 2.1 s | 27 % 5.0 s | 37 % 5.4 s | 40 % 7.2 s |

Making heavy levels heavy costs: heavy ice Medium 40 to 13 %, heavy glass Expert and Master 30 to 13 % (12 to 18 s),
ice heavy + glass Expert 23 to 10 % (21 s). The rest moved within the noise (n = 30: one level is 3 points). Endless
(`--endless --n 20`, one core) p50 / p90 / max: Easy 0.20 / 0.46 / 0.58 s, Medium 0.50 / 0.91 / 1.8 s, Hard 1.6 / 4.6 /
6.0 s (90 % exact), Expert 1.3 / 3.7 / 4.2 s, Master 2.2 / 4.7 / 9.6 s (round 2 on the same seeds: Hard 1.4 / 4.3 /
6.0, Expert 1.2 / 3.4 / 4.0, Master 2.2 / 3.7 / 5.3; the slowest Master level needed 8 tries instead of 2: its paint
candidate needs a fourth solve now and runs into the 2.5 s solve cap).

Still weak: heavy glass from Hard up and ice heavy + glass (10 to 13 %, 12 to 21 s); heavy blasts with two other
specials (blast + ice + cloud heavy: 3 to 20 %, "blast little used": the shortest solution sets off few of the
chains); the combos already listed in AVOID_TOGETHER and AVOID_WITH_FIREFLIES (not measured again).


### Heavy levels in Endless (2026-12-19)

Endless draws heavy levels (35 %) for ice, blasts and glass on Easy and Medium only (`ENDLESS.heavy` in
`endless-gen.js`), and only before `relaxAt`: a device that runs out of time gets a normal level of the feature.
Measured with every level of a pair heavy ("Play custom" with that one special), 12 levels on one desktop core:

| | Easy | Medium | Hard | Expert |
|---|---|---|---|---|
| ice, heavy: exact, p90 | 12/12, 0.6 s | 12/12, 1.7 s | 9/12, 6.0 s | 10/12, 6.0 s |
| blast, heavy | 12/12, 2.9 s | 12/12, 3.4 s | | |
| glass, heavy | 12/12, 0.9 s | 12/12, 4.7 s | | |

Hard and Expert stay out: a phone is 3 to 5 times slower. Endless as drawn by chance (`--endless --n 20`): Easy p90
0.44 s, Medium 0.79 s, Hard 4.4 s (90 % exact), Expert 3.6 s, Master 4.6 s (max 9.5 s), as in round 3.

## Lessons

- **Build structure and score it, together.** A prototype that carved a narrow waist and a colour vein into the shapes
  changed nothing measurable (greedy reached par on 240 instead of 247 of 434 seeds). Only a test that measures the
  structure (the gap between greedy and par, the drop share, the tail) makes it stick. Every new shape, pattern or
  special-bubble rule needs its effect on these numbers checked.
- **Keep the lone-bubble cleanup away from designed singles and pairs** (keystones): they are the puzzle.
- **Thresholds for points need a points-aware reference** (the best of the solver and several playouts), not the
  shortest solution's points.
- **Variety needs a fingerprint of the look, not shape names.**

- **Blasts go off only by a shot next to them (2026-12-18), and they come in chains.** A group popping beside a blast no
  longer sets it off; another blast still does. Measured on 60 blast candidates per tier (tiers 1 to 3), accepted: 5 /
  23 / 2 % with the old placement under the new rule, 12 / 20 / 8 % with blasts allowed on the frontier (depth 0 to 3;
  the greedy check still refuses a spot the obvious first shot takes) and placed next to one already there (chance
  0.8, the rings together clear at most 60 %), asking for one more blast per level. The blast chapter went from 10
  single blasts to 19 blasts, 14 of them touching another; the solutions set off 2 or 3 at once from Medium up.
  `build-levels.mjs --redo blast` makes the levels with a feature anew and keeps the rest.

## Checks to run after a change

Measure before and after, with `tools/bubbles/measure.mjs` (it prints every number below per tier):

```
node tools/bubbles/measure.mjs --n 200                       # plain candidates, seeds 1..200 per tier, in parallel
node tools/bubbles/measure.mjs --n 100 --feature blast       # a feature (stone, blast, breaker, wild, pegs); also
                                                             # --tiers 1,2 --mix stone --bomb --tutorial --nostones
node tools/bubbles/measure.mjs --n 30 --specials blast,ice --goal fireflies --powers   # a combination; also --heavy,
                                                             # --noheavy, --counts blast=8,ice=12 (how many survive)
node tools/bubbles/measure.mjs --levels                      # the shipped campaign (server/internal/catalog/data/bubbles.json)
node tools/bubbles/measure.mjs --endless --n 20              # Endless: time to a level on one core, per tier
node tools/bubbles/measure.mjs --segments                    # Zen and Rush segments: usable share and time
```

Then rebuild the campaign (`node tools/bubbles/build-levels.mjs`, `--fresh` only when every level should change: it
prints accept rates, time and the casual win and star rates per tier), run `pnpm exec vitest run web/src/bubbles` (it
replays every level) and compare `--levels` with the table in "In the game". What to look at, per tier:

- greedy gap: greedy shots minus par (how often 0, 1, 2+), per tier;
- drop share (bubbles cleared by falling), tail share (shots after the last drop of 5 or more), setup-shot share;
- the largest share of the board one colour group clears;
- for feature chapters: the share of the solution's points the special bubbles' shots account for;
- first-screen overlap with the nearest other level, edge-column share, ceiling fill;
- par, solve time per candidate, and how many candidates are rejected and why;
- for the shipped levels: the casual player's win, 3-star and 2-star rates on seeds the judge did not use (3 stars
  should stay near 0.6 / 0.5 / 0.4 / 0.35 / 0.3 from Easy to Master, wins near 1);
- Endless: time to a level per tier (Master must stay well inside its 10 s budget on a phone, which is 3 to 5 times
  slower than a desktop core).

## The campaign of 2130 levels (2026-12-19)

2130 levels, three times Crates' 710 with three times its tier counts (`CAMPAIGN_TIERS` 222/303/675/600/330), so
finishing every level of either game is worth the same points. `features.js` `campaignSlots` lays it out: 17 chapters
of 15 (3 hand-built tutorials from `tools/bubbles/levels/tutorials.json`, checked by `tools/bubbles/hand.mjs`, then 12
generated, Easy to Expert), then 75 waves of 25 mixed levels. A wave's tiers come from cutting the waves' scores by
quantiles, so the counts are exact; 0 to 3 specials per level, more further down; fireflies 14 %, power meter 20 %,
heavy 30 % (not glass from tier 4, not blasts with 3 specials), tall boards from 0 to 25 % of a wave's levels.

**Tall boards.** `candidate(..., { tall })` multiplies the size of the composed level (1.4 to 2: 30 to 57 rows), and
`judgeFor(tier, { tall })` widens the par window sub-linearly (floor +0.25·(tall−1), ceiling +0.6·(tall−1)): a tall
level is not twice as hard to read, and a linear window rejected nearly all of them ("par low"). Measured, 12 seeds
each: 4 to 6 of 12 accepted, 2 to 5 s each; tier 5 with blast and ice 3 of 12 at 13 s. Over 35 rows the final solve
uses a beam of 200 instead of 600.

**The build** (`build-levels.mjs`): a pool per kind of slot (tier, specials, goal, powers, heavy, tall), the
assembly, the final judge, and replacements for what fails, up to 20 rounds. Every candidate and finished level is
cached in `tools/bubbles/.cache/` under a hash of `core/` and `pool.mjs`, so a stopped build continues (`--cores N`;
it runs at below-normal priority). On 10 cores from an empty cache: about 3 hours for the pool, 20 minutes to finish.

What went wrong: the motif gap (a motif not within 25 levels of its last use) was a hard rule, and a few motifs are
on most candidates (pearls on 1671 of 11326, carrot 1460): about 420 slots had no candidate left in every round, and
more candidates did not help. The motif gap and the shape cap are now soft: when every candidate breaks one, the best
is taken at a cost (the motif used longest ago wins). Twins stay a hard rule. The final judge drops 10 % of the
finished levels in the first round (mostly "skill band" and a special unused or idle), then fewer each round; the
build needed 10 rounds.

| tier | candidates | accepted | ms each | levels | par | shots − par | casual win / 3★ / 2★ |
|---|---|---|---|---|---|---|---|
| 1 | 854 | 50 % | 407 | 222 | 4.1 | 4.9 | 0.99 / 0.55 / 0.89 |
| 2 | 2020 | 36 % | 703 | 303 | 6.6 | 5.9 | 0.98 / 0.49 / 0.87 |
| 3 | 7360 | 21 % | 1012 | 675 | 8.5 | 7.5 | 0.97 / 0.40 / 0.86 |
| 4 | 4896 | 28 % | 1740 | 600 | 11.9 | 11.0 | 0.96 / 0.35 / 0.85 |
| 5 | 2008 | 35 % | 2562 | 330 | 16.0 | 16.7 | 0.95 / 0.30 / 0.84 |

The solutions are in `tools/bubbles/levels/solutions.json`, not in the shipped `bubbles.json` (1 MB without them);
the tests replay all of them.
