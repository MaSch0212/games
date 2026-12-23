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
5. **Thin**: clues are taken away in random order while the level stays solvable with the tier's steps and within
   its tier: first half of them with the tier below's steps (cheap), then the rest with the tier's own within a
   budget of `max(120, 120000 / cells)` solves (deterministic, unlike a clock).
6. **Rate** (`classify.js`): the solver's steps, each with a grade, give the tier; a level that misses its tier is
   tried again (80 tries, 30 on large boards; 600 for a small Endless Hard, 2026-12-22: with counts only 30 of 72 had
   no step of their own grade after 80, all had one within 600, in under a second), the closest kept.

The solver (`solver.js`) deduces from what the player sees, on a ladder of graded steps: one clue alone, two clues
with one inside the other, two that overlap, three together, clues with the honey left, and at the top a short trial
(assume a cell, follow single clues for at most three rounds to a contradiction). It never reads the clue under a cap
it only assumed. **"The ladder" below has the grades, the tiers and why** (the paragraphs of the review rounds that
speak of scores and `LIMITS` describe the rating before it).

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
  6 with no trial, Hard up to 14, Expert up to 22, Master above (ceiling 60). (Round 2 changed all of this.) Stars from the hard steps and the size:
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

### Round 2 (2026-12-19)

Sample: 16 levels, seed 2. Same three views.

Found:

- **The score was not stable**: the same puzzle with its cells numbered differently scored 9 to 21 (a tier apart).
  A trial step took the shortest chain among the first few trials that worked, in an order that depends on cell
  numbers, and "chain" counted the cells the queue happened to set.
- **The solver could only join two clues**: a clue holding two others that share no cells (a radius count over two
  counts, a line over two lines) is counting at a glance for a player but took the solver a trial, even a nested one: a
  level rated Master played Hard.
- Feature credit said a run mark did the work when the plain count did; a `?` could erase the last `{}`/`-`.
- **Combs all alike still**: every family stretched to the board's box and cut at a share of it (overlap between
  families 0.7-0.85); the top-to-bottom mirror on most of them. Honey off the rim (belts of 0s, a field of 42 zeros);
  line-clue numbers of neighbouring cells pointing into one gap on top of each other; a crown of line clues on the
  top rim; start cells touching; holes grown into random shapes.
- A `{}` on a line that jumps a hole calls two far cells neighbours, which looks wrong.
- Small boards could not reach Expert (the size divisor never went below 1); full-size Master hit 1 in 5 once combs
  had a fair size.

Changed:

- **Solver**: depth-1 trials try every cell and take all that work as one step (`ways` = how many), so the order no
  longer matters; a trial's chain is counted in rounds of single clues (`ctx.at`), not cells; level 2 takes every pair
  of the clues known when the step began (clues its own decisions show wait for the next step); a new step **three
  clues as sets** (`sets`); a kind of clue is credited only when it did the work (a cell's run mark only when the count
  alone would not decide; a run-marked line whenever it decides, since its mark rarely decides alone).
- **Score**: a step costs `base × ways × 2 / (1 + min(ways, 4))`; bases: two clues 1, with a run mark or the total
  1.5, three as sets 1.75, the total alone 0.5, a trial 3 + 1 per round beyond two (at most 7), a nested trial 10. The
  sum is divided by `max(0.6, (capped / 100) ^ 0.35)`. A nested trial no longer makes a level Master by itself.
  Thresholds, calibrated again on the levels of rounds 1 and 2 against the play reviewers' own tiers: Medium up to 6
  with no trial, Hard up to 22, Expert up to 38, Master above (ceiling 100). One miss left: a 186-cell level felt Hard
  and scores 26.
- **Master** may use nested trials on combs up to 300 cells (they cost little now), on the 16 most recent cells.
- **Shapes**: each comb its own size and proportions (not the board's box): a size from 0.78 to 1 of the shorter
  half-side, its own aspect, a small offset; cut at the family's own outline but at least 45 % of the board (rings keep
  their own); lobes 2-4 with a waist; flowers 3-5 petals, deeper; symmetry on 25-40 % of combs; holes compact (a pair,
  a line of three, a triangle, a rosette of seven on big combs). Overlap between families now 0.5-0.75.
- **Honey**: one nest in three on the rim; the best of six layouts by balance in sixths of the board (20 points) and
  by the widest field of 0s (at most 8 + cells / 40).
- **Clues**: no two line-clue numbers closer than 1.3 cell radii; at most half of them in the top third (soft); start
  cells three steps apart (two on combs under 60 cells); no run mark on a line that jumps a gap; on boards over 200
  cells no line holding more than 6 honey.

After: all 16 hit their tier. Full-size Master: 5 of 5 in a bench, median 40 s, max 44 s (throttled). Open:
`lineRun` asked for but unused on most levels that ask for it; Easy levels open everything from one start (fine) but
Medium/Hard still show stretches of 55-90 % on some levels.

### Round 3 (2026-12-19)

Sample: 16 levels, seed 3. Views: play, teaching (can it make the campaign's introductions?), machinery.

Found:

- **A bug**: every line clue not on the board's border counted as a hole clue (the check asked only whether the
  position behind it was on the board). It hid that `lineRun` went unused, credited holes on levels without any, and
  made the generator burn all its tries on those levels (a full-size Master took 44 s instead of 5).
- Nested trials took the first that worked among 16 cells picked by recency: the same puzzle numbered differently
  scored 25 to 44 and was even unsolved in 4 of 9 numberings.
- A run of nested trials in one knot was charged in full each time (five in a row: 50 for one insight).
- A covered-by-two pattern (a clue whose cells lie in two others holding just its honey) cost a trial.
- The long-easy-run rule let 54-72 % runs through; too many `?` on big boards (42); a line clue could leave the comb
  and come back across a notch; Medium levels of one hard step then a flood.
- Teaching: asking for a feature does not make a player need it (`?` never was; radius came late; hole levels never
  had the add-up of an edge clue and a hole clue on one line).
- Feature credit still generous: pairs credited to a run mark were decided by the counts; trials credited to a run
  mark broke on the count. The failed-trial cache never hit (the honey total marked every cell read).
- Sound: a brute-force check of about 2,000 decisions found none wrong; the same seed gives the same level.

Changed:

- **Holes** are gaps that do not reach the border through other gaps (`outsideOf`); a line clue at one is credited
  `hole` as well as its own kind (`line` or `lineRun`).
- **Nested trials** are tried on the 32 most recent cells (ties by position) and every one that works is taken as one
  step, like depth 1: order-free.
- **Credit**: two clues are compared by their counts first; a run mark is credited only when the counts decide
  nothing. A trial is credited to its clue's run mark only when the mark broke. The honey total is not marked read.
- **Sets** finds both patterns (holds two, covered by two) over all clues against one state.
- **Score**: nested trials one after another with no easy move between cost 10 for the first and 2 for each after.
  Thresholds unchanged (checked again on the levels of rounds 1-3).
- **Generator**: off target also when the longest easy run is more than half the capped cells or 60 cells (Hard and
  up), or a Medium has one hard step; `?` on 2 % + 3 % per tier (+0-2 %) of the empty cells; no line clue across a
  notch outside the comb; a hole level starts with a hole clue and the clue at the outer end of its line.
- **`teach`**: `generate({ ..., teach: feature })` makes a level that cannot be solved without that feature's clues
  (`needed`: the clues taken away, the level must fail within the tier's limits; for `?`: shown as numbers, the level
  must get easier).

After: all 16 hit their tier and use every feature they ask for; the longest easy run 23-50 % on Hard and up. Full-size
Master 5 of 5, median 38 s, max 43 s (throttled).

### Round 4 (2026-12-19)

Sample: 22 levels, seed 4: every tier and size, plus one level teaching each feature. Views: play, look and teaching,
machinery. All three: sign off, with fixes.

Measured: no decision of 1,650 in the sample nor of 84 more levels wrong (brute force); same seed, same level, byte for
byte; 105 of 106 levels score the same under any numbering of their cells (one full-size Master within 54-62, same
tier); every teaching level needs its feature. Hit rates (all features): Easy to Hard every size; Expert and Master
from 18 × 10 up nearly always, below that 0-50 %.

Found: a nested step with 11 working trials cost 44 (more than the whole Expert band: many ways at once are one knot);
full-size Medium to Expert levels still have runs of easy moves up to 90 % of the board; teaching levels technically
need their feature but meet it late (ring, radius), teach a hole clue without its edge clue (never "edge 5, hole 1: 4
between"), or a line of 0; small Masters play like Expert; endgames on the honey total over many caps feel like
bookkeeping; line clues of 10-12 cells across a big hole are hard to follow.

Changed:

- **Score**: a step costs `base × w × 2 / (1 + w)` with `w = min(ways, 4)`. Expert up to 36 (checked again on the
  levels of all four rounds; two misses of nine felt Expert/Master levels).
- **Nested trials** take every cell tied with the last of the 32 most recent, so no cell number decides.
- **Sets** credits a clue and counts a way only when a pattern took something.
- **Teaching** (`teaches`): needed (else far off), met early (at most 40 % of the capped cells decided without it),
  ring lessons show `{}` and `-`, hole lessons have a hole clue and the edge clue of its line (both above 0; thinning
  keeps the pair), line lessons have no line of 0, a radius lesson keeps its radius cell open from the start, `?`
  counts as needed when it makes the level at least a point harder.
- **Pacing** on Hard and Expert with `?`: when the longest run of easy moves is more than half the capped cells or 60,
  a `?` goes on a cell in it (a 0 first) as long as the run gets shorter and the tier holds.
- **Lines** span at most 14 positions (gaps included).

For the campaign build (not written yet): keep only levels whose rating hits the asked tier and that use every asked
feature (`unused` empty), else take the next seed; ask Expert and Master only on boards of 18 × 10 and up; keep Hard
and lower full-size levels rare (their runs of easy moves stay long when they have no `?`).

After: full-size Master 5 of 5, median 39 s, max 43 s (throttled to two cores at below-normal priority).

### Round 5 (2026-12-19): air, after a comparison with hexcells.net

The owner found the round-4 levels denser than Hexcells. hexcells.net's generator runs in the browser; 72 of its
levels (small to large, easy to extreme) measured: the comb fills 45-68 % of its bounding box, 13-28 % of the cells
are open at the start, `?` on 0 % (easy) to 55 % (extreme) of the empty cells, run marks on about 15 %, radius counts
2-18. Ours: 59-83 % box fill, 0-11 % open, `?` up to 19 %. Honey shares were alike (40-49 %).

Changed: an `air` option (0..1, drawn per level unless given) and five more families (columns, islands as separate
pieces, hourglass, diamond, triangle); `reopen` opens 10-20 % of the cells (by tier) after thinning, in batches kept
only when the level keeps its tier, features, lesson and pacing; more `?` (to about 30 % of the empty cells on Expert,
40 % on Master); a few radius counts per level (one per 60 cells, at most four); 80 tries on boards up to 300
positions.

Reviewers (play, look, audit), all "better": pacing far less front-loaded (largest cascade 18-41 cells, was 48-106);
sound (1,426 decisions); Expert and Master tier hits up to 22 × 12 from 13/32 to 29/32. Found and fixed after:

- Air shrank the comb instead of making it lighter: it now bites bays into the rim (round families get one even
  without air) and scatters gaps of two to four cells; the comb keeps its size. Box fill by family on 33 × 17: about
  59-76 % at air 0, 44-64 % at air 1. Ring thickness and column gaps follow air; small boards get air by the square
  root of their size.
- Tiny levels (7-14 cells): a comb must cover 35 % of a board up to 150 positions, 25 % above; islands only from 150.
- `reopen` could make a long run of easy moves or cost a Medium its second hard step: it no longer keeps such a batch.
- Too many radius counts on big boards (8-10): at most four kept on purpose.
- Clue-starved patches (four nested trials in a row) count against a level.
- A hole lesson gets no scattered gaps (its hole is a punched one).
- Full-size Master: smaller combs hit sooner, so levels drifted to 109-177 cells; with the size floor 157-220 cells, 5 of
  5, max 55 s; `generate` now stops at 55 s unless told otherwise (the closest level found).

**Their levels rated by ours** (24, converted to our format): their easy is our Easy (Medium with one pair), their
medium our Medium (Hard on small boards), their hard our lower Hard (score 5-16), their extreme Expert once; five of
their extreme levels (and one hard) our solver cannot finish. Brute force on one: a cell there is decided, but only by
combining clues or the honey total inside a trial (our trials follow single clues). So their hardest levels rest on
endgame counting our solver does not do; nothing of theirs reaches our Master.

### Round 6 (2026-12-19): reviewed against hexcells.net's own levels

The reviewers played and drew hexcells.net's levels (converted) beside ours. Play: their hard steps are two clues
combined, radius with ring clues, and the honey total, in the middle of a level; ours got hard by nested trials, piled
up at the end in patches with few ring clues. Audit: sound (1,363 decisions), deterministic; the knot penalty never
fired, the radius cap was soft, a 55 s cap could end at 66 s. Look: about the same as round 5 (below).

Changed:

- **A trial may follow two clues and the honey total** (`trialPairs`, on by default; at the end it may also assume a
  cell only the total counts). It is tried after plain trials and before nested ones, costs 6 (+1 per round over two,
  at most 9). All six hexcells.net levels our solver could not finish now solve (1-6 ms). Many of our "nested" steps
  were this: our old Expert and Master levels rate a tier lower now.
- **Tiers recalibrated** (`LIMITS`): Hard score 14, peak 7 (plain trials); Expert 30, peak 9 (trials with pairs);
  Master above (a nested trial or more of everything). Their hard levels land in our Hard, their extreme ones in Hard
  and Expert.
- More than one nested trial counts against a level (replaces the knot penalty).
- One family for ten tries (drawn per try, blob and hexagon won ever more often).
- No try starts that would end past `timeMs`.
- Radius counts of at most 7; one per 25 cells, two to eight, a hard cap in `grow`.

Tier hits, 4 seeds each: 63 of 64 at 10 × 7 to 22 × 12, tiers 2-5. 33 × 17 Master 5 of 5, 6-30 s (median 24 s), at most
one nested trial; 33 × 17 Expert 3 of 3, at most 4 s.

Then the look (the look reviewer found round 6 about the same as round 5: thick combs, gaps like cracks, solid families
winning, open cells scattered, few run marks):

- `lace` makes round gaps (one cell, or a rosette of seven) with comb two cells thick around them, until a share of the
  comb touches air: 50 % + 40 % × air. Box fill on 33 × 17: 53-76 % at air 0, 45-63 % at air 1 (hexcells.net 45-68 %).
- The size floor on boards over 150 positions is 20 % (airy full-size combs are 110-180 cells, hexcells.net's large
  ones 117-145).
- A Master of score under 25 (one nested trial in a level otherwise Hard) counts against it.
- Run marks: about one numbered empty cell in seven keeps its `{}` or `-` (thinning took all but one).
- `reopen` prefers cells next to the rim or an open cell (seams), and goes on with fresh batches while its budget
  (16 solves) lasts.

Tier hits, 4 seeds each: 64 of 64 at 10 × 7 to 22 × 12, tiers 2-5. 33 × 17 Master 5 of 5, 6-18 s. The sample (seed 5):
box fill 52-83 % (full size 52-56 %), open 5-25 % (full-size Master and Expert 5-9 %: opening more costs them their
tier).

## Patches (2026-12-19)

A patch is a bordered group of cells whose number counts the honey among them (`rules.js` `patches`). The generator
grows one where the solver is stuck (`grow`, weight 2 beside reveal 1, line 3 and radius 2): the best of sixteen tries (see the review rounds below),
each grown from an undecided capped cell through neighbours not in a patch, three cells or more (two always lie on a
line), its third cell off the line of the first two, and never straight (all cells sharing a cube coordinate). One that
touches another patch is taken only when no other can be grown. Thinning takes patches away like any clue; a level
asked for patches keeps its last.

**Caps** (`patchCaps(cells, otherFeatures, teach)`): about one patch per 18 cells (1 to 10), and their cells together
at most 30 % of a small comb falling to 12 % at 400 cells; each other feature asked beyond the first takes a tenth of
both (down to half); a lesson may use 1.4 times the share (at most 40 %) and one patch more. A patch is drawn from
three cells up to 1.4 times the average size the caps leave (cells / count).

**First measurement** (`node tools/hive/patches.mjs`, six seeds per row, counts and patches): one patch per level of
about 14 cells, often over half a small comb. The caps then allowed one patch per 35 cells and sizes up to 1.6 times
the average: few, big patches. Changed to one per 18 cells and 1.4 times.

**Second measurement**, after the change:

| Board | Tiers | Patches per level | Cells in patches | Sizes | Straight | Touching | Used |
|-------|-------|-------------------|------------------|-------|----------|----------|------|
| 8 × 6 | 1-5 | 1-2 | 25-30 % | 3-8 | 0 | 0/24 | 24/24 |
| 14 × 9 | 1-5 | 1-2 | 16-21 % | 3-8 | 0 | 0/24 | 24/24 |
| 20 × 12 | 1-5 | 1-5 | 11-19 % | 3-8 | 0 | 0/24 | 24/24 |
| 33 × 17 | 1-5 | 1-5 | 8-12 % | 3-7 | 0 | 0/24 | 24/24 |
| lessons 8 × 6, 10 × 7 | 1-2 | 1-3 | 23-34 % | 3-7 | 0 | 0/24 | 24/24 |
| all features 14 × 9, 20 × 12 | 3, 5 | 1-2 | 11-15 % | 3-10 | 0 | 0/24 | 24/24 |

Every tier was hit below Master; Master on a small board with only counts and patches came out 1-2 of 6, as with
counts alone (2 of 6 at 14 × 9: such a board rarely holds a Master), and 6 of 6 with all features. Times stay as before
(median under 4 s at 33 × 17 Master).

### Patch review round 1 (2026-12-19)

Sample: `node tools/hive/sample.mjs <dir> --seed 11 --png --set patch` (16 levels with patches: two lessons, every tier,
sizes up to 33 × 17) and the patch chapter's seven campaign levels. Three Opus reviewers: play (solved nine by hand),
look, machinery (an audit with its own measurements over 96 levels).

Found:

- **Open cells inside patches** (14 of 16 levels): the patch grew through cells already open, and its badge landed
  beside that cell's number, often the same number (badge 2 by an open 2; badge 4, line clue 4 and `{4}` in one corner).
- **Badges crowded by line clues**: the badge took the spot nearest the patch's middle that kept the bare minimum room.
- **Rings**: two patches wrapped all the way round a cell, which then read as a patch of its own.
- **Sizes piled up at the cap** (median 7 everywhere): the best of twelve tries was the one covering most undecided
  cells, which is the biggest.
- **Idle patches** (15 % of patches): a level solved as well without them, mostly after `reopen` opened cells (the
  last patch was kept regardless).
- **Counts of 0 or all** opened too many patches, Expert ones too (a 6-of-7 patch deciding 54 cells in one sweep);
  lessons taught nothing else.
- **Bug**: `thin`'s ordering had no rank for patches, so its comparator returned NaN and scrambled the second pass on
  Hard and up.
- Fine: every level fair, tiers hit as before (Master on small boards as rare as without patches), no straight or
  touching patches, caps kept, levels without patches unchanged byte for byte, earlier daily weeks keep their themes.

Changed:

- A patch grows only through undecided cells, and the generator never opens a patch's cell at the start (grow's reveals
  skip them unless nothing else is left; `reopen` skips them).
- A patch that leaves a cell or a gap with four or more of its six neighbours inside is not taken.
- Each try draws its size (3 to 1.4 times the average); of sixteen tries the generator prefers one that does not
  touch, then one whose count is neither 0 nor all its cells, then the most compact
  and farthest from other patches.
- `dropIdle` after `reopen` takes away each patch without which the level keeps its tier (and a lesson still teaches);
  a level asked for patches that loses its last is off target, and another try wins.
- `thin` ranks patches with line clues.
- A level with an open cell inside a patch is off target (grow opens one only when nothing else is left), and so is a
  lesson whose patches all count 0 or all their cells: lessons teach a part, as the help card does.
- `build-levels.mjs` judges a try by its tier, then whether it shows its chapter's feature, then the other features it
  leaves unused (a 7 × 5 Easy asked for all nine features came out without its patch).
- Badges (`badgesOf`): each spot also pays for every number within 2.4 (line clue, open cell, badge placed), twice for
  an equal one.

After (`patches.mjs`, six seeds): every tier below Master hit 6/6 on every board; sizes 3-8 with a median of 6-7,
none straight, none touching, every patch used; Master as before.

### Patch review round 2 (2026-12-20)

Sample: `sample.mjs --seed 22 --set patch` and the rebuilt chapter. Same three views; the machinery audit measured 264
levels and compared 121 levels without patches against the generator before patches (all identical).

Found: round 1's problems gone (no open cell in a patch, no ring, sizes 3-8, idle patches 0 %, every level fair).
New or left:

- **J shapes**: three cells in a row and a stub, the badge at the run's end where a line clue sits.
- **Numbers in a bite**: an open number or a hole's line clue with three neighbours in the patch reads as the patch's.
- **Badges on a rim crowded with line clues** (every rim spot near some): the cost could only pick the least bad.
- **Small Easy levels and lessons lost their patch** in most tries: thinning keeps the last patch while it takes the
  clues around it, so the patch ends idle and is dropped. A level asked for all nine features on an 8 × 6 comb misses
  its target 15 times in 16 with or without patches: too much for its size.
- **The build judged more loosely than the generator** (a level the generator rated off target could pass); grow's
  fallback still left an open cell in a patch now and then (Hard and up); a lone 3-cell patch on a 60-cell comb looked
  forgotten (the chapter's Hard levels had one); the chapter's first level after the lessons kept an idle patch.

Changed:

- A patch whose longest straight run is 75 % of its cells or more is not taken, nor one that would put an open number
  in a bite (three neighbours inside); grow's reveals and `reopen` skip cells in a bite.
- Thinning tries an open cell inside a patch first.
- `dropIdle` first tries to make an idle patch needed (takes the open cells, line clues and radius counts on and around
  it one at a time while the level keeps its tier and features), then drops it, but not when that leaves another asked
  feature unused; nothing to do without patches.
- Off target: a comb of 50 cells or more whose patches hold fewer than five cells.
- `generate` returns its judgement (`off`); `build-levels.mjs` uses it after the tier and the chapter's feature.
- Badges: when the best rim spot still pays more than 1 for nearby numbers, a corner where three of its cells meet may
  win.
- Tried and dropped: on Easy and Medium, calling a patch useful when it shortens the solution (no difference measured).

After: tiers as before on every board, sizes 3-8, no straight or touching patch but 1 of 90, every patch used; the
chapter's seven levels all with needed patches, none open inside, lessons teaching 0 (`teaches`).

### Patch review round 3 (2026-12-20)

Sample: `sample.mjs --seed 33 --set patch` and the rebuilt chapter. Same three views; the machinery audit measured 632
levels (924 patches) and 636 levels without patches against the generator before patches (all identical). All three
would ship.

Found: no J shape, bite, ring, straight patch or open cell in a patch in the sample; tiers right; 31 of 34 patches
unsolvable without, the rest harder without; badges clear (none within 2.4 of an equal number in the sample). Left:

- `dropIdle` kept the clues it took for a patch it then dropped: 4 of 96 big Easy and Medium levels shipped cells no
  clue counts.
- grow's fallback still put open cells in patches on Expert and Master with counts and patches only (6 of 70 patch-week
  dailies), on tries already off target that won all the same.
- A patch the level is easier without (Hard 6.2 with it, Medium 5.8 without) counted as needed.
- Big combs looked patch-starved: one 5-cell patch on 187 cells.
- Left as they are: lessons both teach a 0 and a partial count where the partial one settles its last cell; a lone
  patch on a big Master often settles only its own last cell; line clues in a bite (5 of 1415).

Changed:

- `dropIdle` puts back the clues it took when the patch stays idle, and keeps the patch if dropping it leaves cells no
  clue counts; idle is solved at the same tier or easier without it.
- `trimOpen` after thinning takes open cells out of their patch when the rest is one piece of a patch's shape and the
  level keeps its tier.
- Off target: a comb over 100 cells whose patches hold under 30 % of the cells its caps allow (`starved`).
- The build tries up to sixteen seeds while a level lacks its chapter's feature.

After: the chapter's seven levels all with needed patches, no open cell in a patch, no uncovered cell, every asked
feature used (the 7 × 5 Easy with all nine too); the other 94 campaign levels unchanged; full-size Master with all
features median 19.6 s, max 27.4 s.

## Comb shapes sharpened (2026-12-20)

The owner found the families too alike. A sheet of all of them showed why: every comb had to cover at least 45 % of the
board, so its outline was cut at a lower level until it ran past the board's edge and was clipped there (a hexagon
became a band with points, a diamond a lump), and bays bitten into the rim took the corners off the rest. Measured
with a nearest-outline test (each comb's outline in a 12 × 12 grid of its box against the families' mean outlines, 1,272
combs over five board sizes): 29 % told apart (chance 9 %), 255 combs below the generator's size floor.

Changed (`shapes.js`):

- **Drawn whole, centred**: each family's own outline (its field above 0), scaled to the largest size at which no
  position just off the board lies inside it (`fit`), a little smaller now and then; then moved to the middle (by whole
  pairs of columns, so the grid's rows stay). The 45 % floor is gone; the generator's size floor stays.
- **Proportions**: hexagon, bean and diamond keep theirs; flowers and triangles stretch half way to the board's
  (unstretched, their points meet the top and bottom first); lobes, blobs, hourglasses partly; columns and islands
  all the way.
- **Families**: bean a lying oval with a round dent in one side (never mirrored top to bottom: two dents are a bow
  tie); lobes a clover (three or four round lobes around a solid middle, notches between); flowers four to six
  petals (three read as a triangle); diamonds lying; columns two to four bands joined by a bar.
- **No bays on shapes known by their corners** (hexagon, lobes, bean, flower, hourglass, diamond, triangle): their
  air is all in gaps.
- **Wild**, a twelfth family: terrain as games make their worlds. Value noise (random heights on a lattice, eased
  between) in four octaves, each twice as fine and half as strong, with a round fall-off towards the edge; a second,
  zoomed-out noise cuts a few big lakes that may split the comb (every piece of 12 cells or 4 % of the board kept, as
  islands); the cut takes 42-55 % of the board (50-62 % below 150 positions, which get no lakes); never mirrored.

After: 45 % told apart (hexagon 73 %, bean 85 %, diamond 80 %, ring 65 %; blob, the shapeless one, 7 %); 0 combs off
centre (was up to 34 of 120 per family); combs bigger (10 × 7 about 40 cells, was 30; 26 × 14 about 161, was 138).
Tier hits on the same 56 runs (7 sizes, Easy to Master, four feature mixes): 49 before and after; median 0.32 s (was
0.34 s). Full-size Master: median 29.5 s, max 34.3 s, 3 of 4 hit (one comb of 254 cells came out Expert).

On the way, open cells in patches came back on other seeds (the tests' fixed seeds now drew other combs): with only
counts and patches, the cells left undecided at the end of `grow` lie in patches, and it opened one of them. Now it
takes such a cell out of its patch as it opens it (the solver needs no word: with the cell open, the old count says
what the smaller patch's does) when the rest is still a patch and the cell is not in its bite; when no cell can leave
cleanly, the patch is dropped (a try left unsolved is thrown away). `trimOpen` also caps an open cell again when that
keeps the tier, and runs once more at the end with `dropOpen`. Open cells in patches and starved patches weigh 3 in
judging the tries (were 1, as the mild flaws). Patch levels (48: 14 × 9 to 26 × 14, counts and patches): open cell in a
patch 0 (was 3), every target hit 24 (24).

## More gaps, rarer 0s (2026-12-20)

The owner played levels from hexcells.net and found them better for their many gaps, and noticed how many 0s ours
had, most on the easy tiers. Their generator (read for ideas, no code taken) skips each cell of the outline with a
chance of 5-25 % (none on one level in ten), with no rule on where; and after placing the blue cells it turns most
cells that would show 0 blue. Measured on 48 levels (10 × 7 to 22 × 12, Easy to Expert, counts / lines / lines,
holes and runs): gaps inside the comb were 6-8 % of its cells, and 0s 23-30 % of the shown numbers (30 % on Easy).

Changed:

- **Gaps** (`lace`): a share of the comb's cells, 6 % at no air to 26 % at full air (at least one), most of them
  inside (a gap at the rim is only a notch), now and then a run of two, side by side or apart: no more rule that a gap
  needs two cells of comb all round and three steps to the next. Only a gap that would leave a cell beside it on two
  neighbours or fewer stays comb. Gaps no longer shrink on small boards (bays and thinner shapes still do).
- **Splits allowed**: every family keeps each piece of 12 cells or 4 % of the board (islands and wild did already),
  so a bay or the gaps may cut a comb in two. And now and then (30 % × air) a **rift**, a winding crack from rim to
  rim, splits it on purpose, kept only when each piece is a fair size. A comb that pruning would then shred by more
  than 15 % tries again with half the air, then with none.
- **0s rare** (`layout`): after the honey is laid out, each empty cell with no honey around turns to honey with a
  chance of 85 %.

After, on the same 48: gaps 11-15 % of the comb, 0s 0-1.8 % of the shown numbers; every target hit (48, as before).
On the 56 runs: 52 hit (49), median 0.21 s (0.32 s), max 6.2 s (25 s). Patch levels: 38 of 48 hit every target (24),
none with an open cell in a patch. Full-size Master: 4 of 4 Master (3), median 7.7 s (29.5 s), max 13.8 s. Gaps and
the missing 0s seem to give the tiers more to work with: more cells meet the outside, and no 0 opens a region for free.

Wild counts twice in the draw of a level's family (about one level in six or seven): it is the one family whose combs
never repeat.

## Octagons and blocks (2026-12-20)

The generator makes levels of every tiling (`generate({ ..., tiling })`, plan 2 of the tilings spec). Hexagon levels
come out byte for byte as before: `generator.golden.json` pins ten levels and the twelve comb families, and two runs of
36 cases each (small boards, empty combs, lines, holes, patches) matched the generator before the change.

How:

- **Combs on a lattice** (`lattice.js`): `shapes.js` draws on positions with a centre, a ring of neighbours, steps,
  mirrors and a centring move per tiling. Octagon boards in doubled coordinates (octagons at even/even, squares at
  odd/odd); blocks on units. Pruning keeps two or fewer neighbours out on every tiling, which on octagons also drops a
  square that touches fewer than three octagons. Gaps fill with five sixths of their ring as cells; rifts on other
  tilings follow a heading (turns of an eighth).
- **Packing** (`tilings/pack.js`): a block comb is cut into blocks in random order. Each unit draws a size (1×1 66,
  1×2 and 2×1 10 each, 2×2 6, 1×3 and 3×1 2 each, 2×3 and 3×2 1.5 each, 3×3 1) and takes the first placement that
  covers it on free units, else stays a single square. On a full 13 × 9: single squares 64 % of the area, 1×2 and 2×1
  19 %, 2×2 7 %; 2.1 blocks of 2×2 and 0.26 of 3×3 per level (the prototype the owner played: 58 / 21 / 11; packing
  row by row fits more, but the spec asks for random order, and with only the unit as top-left 75 % stayed single).
- **The board, then honey**: the comb becomes an all-empty level, parsed; honey, lines, patches and start cells then
  work on cells, asking the geometry for steps between cells (`cellSteps`), line walks (`next`) and line keys
  (`lineKeys`: patches on one line are refused).
- **Line clues on blocks** start at any unit of a block's side that faces a gap or the border against the line
  (under a hole in the middle of a wide block too); two units giving the same cells keep one line.
- **Sizes** (`sizes.js`): `sizeFor(tiling, w, h)` gives the board standing in for a hexagon board, about as many
  cells and the same shape, clamped to the largest (octagons 29 × 17, blocks 33 × 17): hexagon 7 × 5 → octagons 9 × 7,
  blocks 7 × 6; 14 × 9 → 19 × 13 and 15 × 11; 33 × 17 → 29 × 17 and 32 × 17.

Measured (bench full-size Master, three seeds; sample of 23 levels per tiling, sizes through `sizeFor`, seeds 1000+):

| | full-size Master | sample hits | sample time max | largest boards' capped cells (tiers 4-5) |
|---|---|---|---|---|
| hexagons | (as before) | 23 of 23 | 12.6 s | 133-171 |
| octagons 29 × 17 | 2.1-3.6 s | 23 of 23 | 3.0 s | 72-112 |
| blocks 32 × 17 | 2.6-3.8 s | 23 of 23 | 4.8 s | 129-235 |

**Radius on blocks**: a 1×1's reach holds 15 cells (median; 35 at most), a 1×2's 17, a 2×2's 21, a 3×3's 36. A count
over 30 cells is arithmetic, so the generator offers a radius clue only on a honey cell whose reach holds at most 20
cells (and at most 7 honey, as on hexagons). The radius clues the sample used reached 8-17 cells.

(The sample tool's seed was NaN without `--seed`, so every level of a sample used seed 0; fixed with this round. The
older sample numbers above stand: they were levels of one seed, not wrong ones.)

For the difficulty work after the tilings (all three tilings, the owner's request): the largest octagon board holds
fewer cells than a hexagon one (clamped at 29 × 17), so its Expert and Master levels are shorter; a blocks Master reached
a score of 78.9 (hexagons stay near 30-35). No per-tiling change to the classifier yet.

## Blind play test (2026-12-20)

Ten testers each played five levels through `tools/hive/play.mjs`, without being told the tier. That made 50 Endless
levels, 10 per tier: 6 hexagon, 2 octagon and 2 block levels each, every one exactly on its tier, at Endless's board
sizes. For each level they reported how hard it felt (1–5), where a normal player would get stuck, and how many minutes
such a player would need.

What they found:

- **The tiers' order held.** The average felt difficulty climbed from 1.4 (Easy) to 4.1 (Master); score and felt
  difficulty correlated at 0.75.
- **Hard was too easy.** Every Hard level with no trial (peak 1.5–1.75) felt Medium, even at a score of 6–7. Hard
  levels felt Hard once they needed a small case split.
- **Expert spread widely.** Hexagon Experts with scores of 15–25 often felt Hard; octagon and block Experts with
  overlapping radius counts felt Expert. Scores up to about 32 felt like Hard or Expert.
- **The honey total was the step people miss.** Testers named it in most levels, especially for cells no clue touches.
  The solver already prices a pair with the total like a run mark (1.5), and none of the 50 levels had a step that used
  the total alone, so raising that cost changed nothing.
- **Three levels made testers guess** (octagon Master 5301, hexagon Expert 4005, hexagon Master 5001), though the solver
  solves all three. They are fair, but harder in practice than their score says.
- **Par ranked well** (0.94 on a log scale). Compared with Easy, though, it ran 15–25 % short from Hard up: a case split
  was priced at 20–60 s, and testers said people stall for minutes there. In absolute terms the owner finds Easy and
  Medium pars too long, so only the shape came from the test.

Changed:

- **`LIMITS`**: Medium up to a score of 10 with no trial (peak 1.75: three clues as sets are still Medium), Hard up to
  20, Expert up to 33. Tier matches with the testers rose from 23 to 32 of 50; the mean distance from the felt tier fell
  from 0.63 to 0.43.
- **`stepSeconds`**: finding a move 0.5 s (was 1), a single clue 1.5 s per cell (was 2), a pair with the total 12 s
  (was 9), sets 14 s (was 12), a trial 40 s plus 8 per round (at most 75; was 20 + 5, at most 40), a trial with pairs
  60 s plus 8 (at most 100; was 30 + 5, at most 45), a nested trial 120 s (was 60). On the 50 levels, par compared with
  before: Easy × 0.80, Medium × 0.87, Hard × 0.95, Expert × 1.10, Master × 1.16.
- **Campaign**: `build-levels.mjs --rerate` rated every kept level anew. 73 kept their ids, with new par and star lines;
  30 had left their slot's tier and were made anew. Hive was not released yet, so the 24 changed hexagon ids were
  re-pinned (`campaign-ids.json`).
- **Dailies and holidays** (`server.js`): dailies are Hard Monday to Thursday and Expert Friday to Sunday, as in
  Crates. Holidays keep Crates' Medium to Master. A daily level's par stays within 10 minutes (`PAR_MAX`), a holiday
  level's within 20 (`HOLIDAY_PAR_MAX`); a longer level is made again on a board 15 % smaller, up to four times.

## Campaign within 10 minutes (2026-12-20)

The owner wants most campaign levels short and a few long ones in the finale. A campaign level's par stays within
10 minutes (`PAR_MAX` in `campaign.js`). Only the long slots may run longer: the challenge's last level, and as many
tail Masters as keep the long ones at 5 % of the levels so far, on the biggest board. The build makes a level that runs
over the cap again on a board 15 % smaller, up to four times; `--rerate` remakes kept levels that run over.

Rebuilt: 10 levels remade, all on their tier. Par now (median / longest, minutes): Easy 1.0 / 1.7, Medium 1.9 / 3.8,
Hard 4.1 / 6.0, Expert 7.1 / 9.3, Master 9.7 / 16.3. Over 10 minutes: only the five long slots (13.6–16.3).

## Clue mix (2026-12-20)

A daily, a holiday and a finale level (challenge and tail) ask for nearly every clue: `clueMix(key)` in
`core/features.js` keeps all of them in half the levels, drops one in about a third and two in the rest (never the
counts or the line clues). Levels with few clues played dull. The week's theme is now only its cells (hexagons, or from
2027-01-18 octagons or blocks in about one week in five); a clue is no longer a theme. The campaign builder tries more
seeds while a level outside a long slot is over the 10-minute par cap.

## The full campaign (2026-12-20)

The owner asked for a campaign as long as Crates', with more Medium and Hard levels. The tail is now `TAIL` (637)
levels long, for 710 in all, and `tailTier` leans on Medium and Hard: Medium and Hard in its first fifth, Expert from
there, Master from the middle on, the most of both at the end, a Medium or Hard breather every sixth level. The
campaign now has 20 Easy, 164 Medium, 278 Hard, 153 Expert and 95 Master levels (Crates: 74, 101, 225, 200, 110).

Built with `build-levels.mjs --tail 637 --rerate --workers 18` in 6.5 minutes: 81 levels kept, 22 remade because their
slot now asks another tier, 607 new, all on their tier. Median par 4.8 minutes; only the 35 long slots run over 10
(at most 28). Hive is in Beta, so the 18 hexagon slots whose id changed were re-pinned (`campaign-ids.json`), and every
new hexagon slot was pinned.

## What Easy and Medium may ask (2026-12-20)

The owner found campaign level 6 (basics-4, Medium) unfair for a new player: its end needed the honey total (the sign
over Pim, never explained), and its middle two clues that only partly overlap ("the 1 allows at most one of the two
shared caps, so the 2's third cap is honey"). Pairs where one clue's caps all lie in the other's are plain subtraction
and stay Medium; partial overlaps and the total are Hard.

Changed:

- **Solver**: `overlap: false` pairs two clues only when one's capped cells all lie in the other's (sets, three clues
  counted at a glance, stay).
- **`limitsFor`**: Easy and Medium solve with `useTotal: false, overlap: false`.
- **`rate`**: a level rated Easy or Medium whose solve used a pair or the total is solved again without the total and
  partial overlaps; unsolved it is Hard, else it takes the higher tier of the two.
- **Help**: a card for the honey total (`scene.total`), opened on the first level that cannot be solved without it.
- **Tips** on every tier, charging in 60 % of the par (30 s to 3 min, `tipMs`).

Before: 131 of the campaign's 184 Easy and Medium levels needed one or the other (95 of the first 101 levels used the
total somewhere). Medium samples (10 × 7 to 18 × 10) still hit their tier with two or three subset pairs each.
`build-levels.mjs --rerate` made the 131 anew (10 s); Hive is in Beta, so the 109 hexagon slots whose id changed were
re-pinned. The golden levels and the tiling samples were written again (Easy and Medium levels change).

The owner then found the early levels full of 0s (up to ten in one group): the first 101 slots were built before "More
gaps, rarer 0s" and kept by every later build. `build-levels.mjs --redo` now takes several keys (comma-separated, a key
ending in `$` is that slot only); the first 101 slots were made again: 73 came out as they were (already the newest
generator's), 28 anew. No level has a group of more than three 0s now (two have one of three). With the rule above,
179 levels changed since v1.8.0; their hexagon ids were re-pinned.

## The ladder (2026-12-21)

**Why.** The owner played the released levels against hexcells.net's: a Medium already asked for "this 2 and that 1
share two cells, so one of them is honey and the 1's other cells are empty", Expert and Master were "nearly unsolvable
for a human", and a tip often lit one cell and no clue. The rating until then was a score: a cost per hard step over
the board's size. It said how *much* hard work a level held, not *what kind*: two clues were one kind of step whether
the player compared a 1 with the 2 beside it or two line clues across twenty cells, and a trial of any length was
allowed from Hard on. The smoke test with the new solver showed it: of the 103 campaign levels most Mediums need grade
3, the Hards grade 4 or 5, and nearly every Expert and Master a step off the ladder altogether.

**hexcells.net's tools** (the level checker and generator the page ships as a web worker; read, not copied). Its
"human scale" has four techniques, each an exact count over the hidden cells of up to three clues taken together (the
*window*): one clue, a pair, a triple, and clues with the number of blue cells left once few cells are hidden. It never
uses a trial. A difficulty is a cap on that: easy one clue (and the count with 8 cells left), medium pairs in a window
of 10, hard triples in 14, extreme triples in 20. A level's difficulty also needs a share of cells decided above one
clue (medium 25 %, hard 35 %, extreme 40 %) and, for hard and extreme, a share at three clues (10 %, 14 %); it opens
with a single-clue step of three cells or more; and the generator steers each clue it adds toward a step of the wanted
kind. A pasted level that needs more than triples is "extreme" if a one-cell search solves it, else "cannot be solved
without guessing".

**The grades** (`gradeOf` in `solver.js`). A step is graded by what it asks the player to hold in view: how many clues,
how they lie to each other, and the size of the window (the capped cells they count together). A step of a grade is
taken only when no lower grade decides anything.

| Grade | Step | Window |
|---|---|---|
| 1 | one clue (its count, its run mark), or the honey left alone | |
| 2 | two clues, one's capped cells inside the other's (`inside`); one clue and the honey left (`count`, to 16) | 10 |
| 3 | two clues that overlap (`overlap`): the owner's "exclusion"; a pair with a run mark (8); a clue that holds two others (`holds`, 12); `inside` to 16; `count` with one clue to 24, with two apart to 12 | 10 |
| 4 | `overlap` to 14; three clues together (`three`, 12); `holds` to 18; `inside` to 24; `count` to 18 with two clues apart, 14 with two overlapping | 14 |
| 5 | `overlap` to 20; `three` to 18; `holds` and `count` to 24; `count` with three clues that share nothing (to 24; on octagons and blocks to 14), never below this grade; and any three clues that are hard to hold together (below) | 20 |
| 6 | beyond the ladder: wider windows, every trial (suppose the opposite and follow the clues until one breaks) | |

Since the second verdicts (2026-12-22, "After the second verdicts" below) three clues are also graded by **what they
are** (`mixOf`): of three kinds (a number on a cell, a honey count, a line clue, a patch), or with two line clues
among them, they are grade 5 in any window of the ladder; with the honey left, when not all three are numbers on
cells. On octagons and blocks any three clues are a grade higher (past 5: off the ladder), and on blocks two clues
with a patch among them are never grade 2. **No trial is on the ladder** (grade 5 held a short one until then).

`solve(board, { scale })` uses the ladder up to that grade and nothing else; without `scale` the solver also takes
grade 6 steps, so any level that needs no guess is still solved (the editor, old levels).

**The tiers** (`classify.js`), from the owner's wishes and hexcells.net's caps:

| Tier | Hardest grade | And |
|---|---|---|
| Easy | 1 | one clue at a time |
| Medium | 2 | |
| Hard | 3 | at most `fewFor` = 2 + cells / 60 steps of grade 3 (more: Expert) |
| Expert | 3 or 4 | at most `fewFor` steps of grade 4 (more: Master) |
| Master | 4 or 5 | at most `masterMax` = 4 + cells / 40 steps of grade 5 |

A level with a grade 6 step is `beyond`: the generator never makes one. `lean` is a level that holds too little of
its tier's work (`shortfall`: a Medium with one pair, a Hard without a grade 3 step, a Master with one grade 5 step):
the generator counts it as a miss by one and prefers another try. A level that opens with a hard step (no
single-clue start) is a miss by one too, and from Hard on one whose harder steps come right after one another
(`spaced`).

**The honey left stays out of Easy** ("What Easy and Medium may ask" above kept it out of Medium too; "After the
first verdicts" below gave it to Medium): `limitsFor` solves Easy with `useTotal: false`, and `rate` rates a level that
came out Easy with the honey left from a solve without it; one that cannot do without is Medium. That section's
`overlap: false` is gone: two clues that only partly overlap are grade 3, which Easy and Medium never reach.

The owner's request for Master was "very hard but not unfair": no notes system, so no long chains to remember; trials
allowed but short (two or three steps); a bit above hexcells.net's hardest. Hence trials only at grade 5 and only
three rounds deep, and windows of at most 24 cells. (After playing Expert in the second round the owner dropped
trials altogether: see "After the second verdicts".)

**The generator** grows and thins with `limitsFor(tier)`, the ladder up to the tier's grade (the cheap thinning pass with
the tier below's). Nothing else
changed: shapes, honey, marks, patches, pacing.

**Tips** carry the technique (`TECHS` in `tips.js`: single, run, left, inside, overlap, holds, three, count, and
deep for a trial, which only a level made before or a player's own can ask for) and always the clues: a trial's are
the clues of its chain, traced back from the clue that breaks. A tip takes
the clues on the board before the honey left, unless counting is the easier grade. Which cell is chosen by what
follows it: one a single clue follows, of the easiest step or else of a harder one up to the level's grade, else one
that makes a harder step possible, and several cells as one tip when only together they lead on (`findTip`'s comment
has the order; the solver's `peek(g)` gives a grade's cells
without the easier ones applied first; `docs/hive-difficulty.md`, 2026-12-22).

**Par** (`par.js`): seconds per step by grade (find + 0, 7, 14, 30, 50 for grades 1 to 5, 4 more with the honey
left) at first; since 2026-12-22 from the owner's times (find + 0, 4, 30, 45, 60, and 0.8 s of thought per cell a
single clue decides; "After the second verdicts").

**Measured** (hexagons unless said; 4 feature mixes × 2 seeds per size):

- Every tier hit on every size, 8 × 6 to 26 × 14: Easy to Expert in 1 s or less on average (2.1 s at most), Master
  3.2 s on average at 22 × 12 (10 s at most). Octagons and blocks the same (Master 1.7 to 3.4 s on average, 7 s at
  most). Full size (30 × 16 and 33 × 17, every clue, all three tilings): every tier hit, 10 s at most.
- Steps above one clue per level: Medium 2 to 6 of grade 2; Hard 1 to 4 of grade 2 and 1 to 3 of grade 3; Expert 1 to
  4 of grade 3 and 1 to 3 of grade 4; Master 1 to 3 of grade 5 on top. Share of cells decided above one clue: Medium
  and Hard 8 to 20 %, Expert 19 to 33 %, Master 17 to 35 % (hexcells.net asks 25 to 40 %: ours are gentler on
  purpose).
- Master on plain counts only often stays lean (one grade 5 step): counts alone give few kinds of deduction. With
  lines, marks or patches it meets its floor.
- **hexcells.net's own checker** on 50 levels of the new generator (10 per tier, no patches) and 17 of the campaign
  before it (pasted into its page as level text and judged by its worker):

  | Ours | new generator | campaign before |
  |---|---|---|
  | Easy | 10 easy | |
  | Medium | 10 medium | 5 medium |
  | Hard | 9 medium, 1 hard | 2 hard, 2 extreme, 1 "cannot be solved without guessing" |
  | Expert | 6 hard, 4 extreme | 3 extreme, 2 "cannot be solved" |
  | Master | 7 extreme, 3 "cannot be solved" | 2 extreme |

  So Hard is the upper end of its medium, Expert its hard and extreme, Master its extreme and a little past it (the
  three it could not solve need our grade 5 `three` or a three-round trial).

  Repeated on 2026-12-22 with the ladder as it is after the second verdicts (245 levels; `docs/hive-difficulty.md`,
  the finding of that day): Easy 12 of 12 easy, Medium and Hard 24 of 24 medium, Expert 5 medium, 41 hard, 14
  extreme, Master 24 hard, 64 extreme, 1 of 89 it could not solve. The one step of ours its ladder does not have is
  the honey left with three clues (it counts the blue left with two at most): every level with one is "extreme"
  there, by its one-cell search, or the one it could not solve.

**Not done.** The campaign (`hive.json`) still holds the levels of the score rating with their old tiers: rebuilding
it is the owner's call after playing the test pack (`tools/hive/pack.mjs`, 50 levels at `/hive/try` in dev, each with
a verdict to give). The leaderboard's points and par times wait for measured play times.

## After the first verdicts (2026-12-21)

The owner played levels 1 to 21 of the pack (Easy, Medium and five Hards) and gave each a verdict. All twelve hexagon
levels with one or two kinds of clue fit their tier but one; every miss had one of three causes the tier did not
measure.

| What the owner found | Levels | Changed |
|---|---|---|
| A Hard whose only grade 3 step counted the honey left was "too easy", and "introducing this on Medium makes sense" | 19 (and 22, 25, 26, not played: the same) | The honey left is Medium's: `limitsFor` keeps it from Easy only. One clue with the honey left is grade 2 to 16 caps (was 10) and grade 3 to 24 (was grade 4). `lean`: a Hard needs a grade 3 step that is not such a count (`stats.left`). |
| An Easy with radius counts, or with lines and patches on 14 × 9, was a Medium; a Medium with every clue a Hard | 5, 6, 15 | `featuresFor` (`features.js`): a *drawn* Easy has counts and one simple kind (line clues, or the run marks), a drawn Medium three kinds at most. Used by Endless when it draws the clues and by Medium holiday levels; a player's own pick and a campaign lesson stay as asked. Easy boards were at most 12 × 8 already (`SIZES`), the pack's 14 × 9 was its own. |
| Every octagon and block Medium was a Hard, the block Easy a Medium ("the diagonals are hard to remember"); they took 1.3 to 1.6 times the par, hexagons a quarter to two thirds of it | 4, 10, 11, 15, 16 | `WIDE` (`solver.js`): off hexagons a window counts 1.3 times its cells, so a step is a grade-2 one to 7 cells instead of 10, and so on up the ladder (not for counts of the honey left, whose window is the whole board). `fewFor` allows one step fewer of a tier's own grade. Par × 1.4 (`par.js` `SLOWER`). |

Not settled by this: an Easy on blocks is still single clues, only with more time; what is hard there is seeing a
cell's neighbours, which is the campaign intro's and the help's to teach. Five octagon and block levels are a small
sample, played by someone new to them; the pack's second round has their Hards too. Hexagon pars look about twice too
long on Easy and Medium (0:15 of 1:00, 0:36 of 1:35, 0:50 of 2:05); left for when more times are in. The pack page now
reports the time per step (the longest wait before one of its cells, tips left out), not per cell.

Measured after the change: the pack's 50 slots (round 2, ids `pack2-NN`) each hit their tier with nothing amiss on
the first seed (46) or within twelve; every Hard has an `overlap`, `holds` or wide `inside` step. Octagon and block
Mediums now hold two to four narrow pairs where they held two wide ones.

The owner's plan for the campaign, for its rebuild: lessons on each clue with Easy and some Medium levels and no Hard;
then, with every clue met, from Easy up again, harder by and by, with easier levels sprinkled in; Master very late and
rare (a rough mix of 15 % Easy, 35 % Medium, 30 % Hard, 15 % Expert, 5 % Master was proposed, not decided). Two or
three lesson levels per solving technique just before the tier that first asks for it (the generator would need to
check a level needs the technique, as `needed` does for a clue). An "Extreme" difficulty for Endless (levels off the
ladder) was discussed for later: it is close to the old Expert and Master, and a sixth tier touches the shared frame.

## After the second verdicts (2026-12-22)

The owner played levels 1 to 37 of round 2 (`docs/hive-difficulty.md` has every verdict and note). Easy, Medium and
Hard held (26 of 28 fit). Expert did not: five of nine too hard, a tip on eight. Master was not played: "expert was
already very difficult, so my guess is that master will just be unreasonable to solve, especially with the trials
strategy". Broken down by the clues of their grade 4 steps, the Experts that fit asked for three numbers on cells
(also with the honey left) or a wide pair; those too hard asked for a line clue among three, three kinds of clue in
one step, the honey left with line clues, or any of it on octagons.

**Changed** (the owner: "Apply those changes now", and "dropping trials all together is a good idea, even on extreme"):

| What | Where |
|---|---|
| No trial on the ladder. Grade 5 is the widest windows and the three-clue steps too hard for Expert; a level that needs a trial is `beyond` | `solver.js` `run` (`CHAIN_MAX` and the chain cap are gone) |
| Three clues of three kinds, or with two line clues, are grade 5; with the honey left unless all three are numbers on cells (since the check against hexcells.net's ladder later that day: with the honey left always) | `gradeOf`'s `of`, `mixOf` |
| On octagons and blocks three clues are a grade higher; on blocks two clues with a patch are grade 3 at least (a blocks Medium with patches was too hard) | `gradeOf` |
| A hexagon Hard holds two places of its own grade (a step's `spots`: the sets of clues its cells rest on). Round 2's level 22, the one Hard found too easy, had one; 19 and 28 had one step with two and fit | `shortfall` (`lean` is `shortfall > 0`) |
| Expert's floor: a grade 4 step and three of grade 3 and up (four on 80 capped cells and more). Master's: two grade 5 steps and four of grade 3 and up (five on 150 and more) | `shortfall` |
| Harder steps (grade 3 and up) lie apart: at least `RELIEF` = 3 cells decided by easier steps between two of them | `classify.js` `stats.close`, `spaced`; kept by `thin` and `reopen`, a miss by one in `generate` |
| `reopen` keeps what a level has of its tier (it took hard steps away from a level that was lean already) | `generator.js` |
| The par from the owner's times; octagons × 1.6, blocks × 2 | `par.js` |
| The guide's "What if" card is gone; a tip on a step no card explains (a trial on an older level) says what to do and has no button to the guide | `guide-scenes.js`, `Game.tsx`, `strings.ts` |

**Spacing.** The owner: "It is not very fun to be stuck on one move just to move on to another move where players
get stuck again." In round 2's pack 22 of the 34 Hard to Master levels had two harder steps with fewer than three
easy cells between them (3 of 12 Hards, 9 of 12 Experts, every Master, up to five such pairs in one). The solver takes a harder step only when no easier one
is left, so two in a row are two moments of being stuck. Thinning now refuses a clue's removal when it would bring
two harder steps together. A Master allowed one such pair hit a little more often (38 of 60 against 33): not worth a
second rule, so none on any tier.

**The new grades against the verdicts.** Round 2's pack rated anew: the five Experts found too hard and level 30
(played with two mistakes and a tip, "fits") come out Master, with one to three grade 5 steps and four or five of
grade 3 and up; 29, 31 and 33 (too easy, fits, fits) stay Expert; the blocks Medium found too hard (16) is a Hard;
every Master of that pack is `beyond` (it needs a trial).

**What a single try gives** (measured, hexagons 22 × 12, every clue, 100 tries each): the generator makes a level in
0.1 to 0.2 s and relies on tries. A try comes out at the asked tier about half the time; with a grade 4 step and four
or more of grade 3 and up in 9 of 100, five or more in 3; Master with two grade 5 steps and four or more in 19, five
or more in 11, six or more in 7. Before the change it was no better (Expert 4 of 50 tries, Master 2 of 50): the old
floors were met by trying up to 80 times. Hence the floors above, which are also what the verdicts say an Expert and
a Master hold.

**Tried and dropped** (neither raised the share of tries that hit): steering the thinning (of the next four or
eight clues that could go, the one after which the level lacks least of its tier), steering the growing (of eight or
sixteen start cells, the one that leaves a hard step to take), and thinning all the way at the grade below first.
Steps of exactly the tier's grade are rare in a board whatever order the clues go in; what helps is a floor that
fits and another try.

**Measured after the change** (4 sizes 14 × 9 to 26 × 14 × 5 clue mixes, one seed): Hard hits 59 of 60 across the
three tilings (0.2 to 0.3 s on average, 1.4 s at most), Expert 50 of 60 (0.8 to 1.1 s, 3.9 s at most), Master 33 of
60 (1.1 to 1.9 s, 7.5 s at most; before the change 7 of 20 on hexagons). The misses are lean levels: plain counts
only, and Master without line clues (its own steps need them: of twelve seeds for 18 × 10 with run marks, `?` and
honey counts none had two). Full size Master (`bench.mjs`): 0.5 to 12 s on the three tilings.

**The par** from 26 levels the owner played without a tip. Their time over the old par: Easy 0.2 to 0.4, Medium on
hexagons 0.3, Hard about 0.8; blocks on Medium 0.85 where hexagons were 0.3. The longest pause per step was (median)
7.4 s with a single clue, 8.6 s at grade 2, 18.8 s at grade 3, 39.5 s at grade 4 (seven steps). Whole levels with
grade 3 steps took longer than those pauses add up to (a least-squares fit over the hexagon levels gave about 1.7 s
per cell and 40 s per grade 3 step, on fourteen levels). Set: 0.8 s of thought per cell of a single clue, + 4, 30, 45
and 60 s for grades 2 to 5, octagons × 1.6, blocks × 2. With it the owner's times are 0.3 to 0.65 of the par on
Easy, 0.4 to 0.9 on Medium, 0.5 to 1.1 on Hard (one Medium 1.6, one octagon Hard 1.6). One player: a first fit.

The round 3 pack (`pack3-NN`): 30 levels, two blocks Mediums, four Hards, twelve Experts and twelve Masters; every
slot hit on the first seed but two. Its Experts' grade 4 steps are three numbers on cells, wide pairs and counts with
the honey left; its Masters' grade 5 steps are two line clues with a third clue, three kinds, and on octagons and
blocks three clues of any kind.

### The honey left with three clues is Master's (2026-12-22)

hexcells.net's ladder counts the blue left with two clues at most; ours took three (that share nothing) at grade 4
to 14 caps when all three were numbers on cells, else at grade 5. Its checker called every level with such a step
"extreme" by its one-cell search, and one of 245 unsolvable (`docs/hive-difficulty.md`, the finding of that day). The
owner: "Master only". Now grade 5 always (to 24 caps, on octagons and blocks to 14 as before); two clues with the
honey left stay as they were.

Measured after it, as above: Hard 59 of 60, Expert 48 of 60 (was 50), Master 34 of 60 (was 33); every miss a lean
level of its tier. The pack made anew (`pack4-NN`): every slot hit, 25 of 30 levels the same as round 3's (9, 11,
19, 20 and 21 are new), no Expert counts the honey against three clues.

## The campaign made anew (2026-12-22)

The campaign was the last thing still made by the old score rating: many of its Expert and Master levels needed a
step off the ladder. `core/campaign.js` is a new plan (an introduction that teaches, a main part with every clue
mixed; `docs/hive-difficulty.md` has the shape and why), and all 710 levels were generated anew:
`build-levels.mjs --fresh --workers 18`, two minutes, every level on its slot's tier.

**Lessons on a technique** are picked, not built: the generator is unchanged. For such a slot the build tries seeds
on a tiny board (up to 800 on Medium, 500 on Hard, 400 on Expert) and scores each level by what it asks for
(`techniqueSteps` in `core/tips.js`: the solver's steps taken as a tip takes them, each with its technique and
variation): 60 off when the technique is missing, 40 for each technique taught later, 5 when the variation wanted is
missing, 2 for each other harder step, 1 for each use of the technique beyond two. Measured on tiny Mediums with
counts only: 95 % ask for one inside another and for a count with the honey left together, about 3 % for one inside
another alone, under 2 % for the count alone, under 1 % for the honey left. On tiny Hards two clues that overlap
alone come in about 5 %; a clue that holds two others is the rarest. Three clues alone come in about 8 % of tiny
Experts. The generator's own judgement only breaks ties there: it wants more of a tier's work than a lesson has
(`lean`).

Tiers: 121 Easy, 243 Medium, 228 Hard, 106 Expert, 12 Master. Par, median / longest in minutes: 1.2 / 3.8, 1.8 / 5.9,
3.6 / 8.7, 6.1 / 10.0, 9.6 / 17.7. `campaign-ids.json` pins the 575 hexagon levels again (all ids are new).

## What the Options tell the generator

Endless's Options and the editor's Generate share their choice of clues. Endless hands it to `makeEndless`
(`core/endless.js`), the editor turns it into the clues to fill with (`wishOf` in `state/fill.ts`). Honey counts are
always there.

- "Surprise me" with some clues switched off is `allow`: every clue is drawn by chance as ever (`randomFeatures`), and
  what is not on the list is left out. Line runs and lines in holes need line clues, so without those they stay out too.
  With nothing off no `allow` is given.
- "Only my pick" is `pick`: in Endless each clue of it comes with 70 %, at least one always does (`someOf`), so the
  levels differ; the editor makes one level and asks for all of them. Line runs and holes bring line clues along. An
  empty pick makes levels with counts only.

What is drawn, in either way, keeps to what the tier carries (`featuresFor`), so an Easy of Endless may have fewer kinds
than were picked. An Extreme has every kind, whatever was chosen (below).

## Extreme (2026-12-22)

The owner asked for a difficulty above Master for Endless: Master's kinds of step without Master's cap on how many
(`masterMax`), no trials, and no spacing between the harder steps.

**The cap was not what holds a Master back.** Measured on Master's boards (40 tries each, every kind of clue): a
Master has one or two steps of grade 5 (median 1, most 4) and four harder steps in all (grade 3 and up), against a cap
of 5 to 9. Lifting the cap alone changed nothing. The solver takes the easiest step there is, so most cells of any
level fall to single clues; the harder steps are the few bottlenecks thinning leaves.

**What makes more of them**, in order of effect:

- *Every kind of clue.* The hardest steps are three clues of three kinds or with two line clues. With counts only a
  try held one step of grade 5 (most 1 in 40 tries, two harder steps in all); with counts and line clues a median of
  1 and at most 4. So an Extreme always has all eight kinds, whatever the player chose.
- *Thinning all the way.* For an Extreme every clue gets its turn with the tier's own limits and no budget (a try
  still takes under a second), and no cell is opened afterwards (`reopen` gives a level something to start from and
  takes harder steps away).
- *No spacing*, as decided: a clue may go although two harder steps then follow each other.
- *The pick of many tries.* A try is an Extreme when it is rated Master, is on the ladder and holds three steps of
  grade 5 and, of grade 3 and up, four and one more per 50 capped cells (`shortfall`, tier 6). Single tries, medians:
  five harder steps on 26 × 14 and six on 33 × 17 against four of a Master; the bar is what about one try in ten
  holds. With every kind of clue one worker found one in 12 of 12 runs, within 8 seconds; the game runs three.
  A stricter bar (five and one per 40) was missed by one worker in 4 of 12 runs, after up to 45 seconds.

So an Extreme has about one and a half times to twice a Master's harder steps: for example 3/1/5 of grades 3/4/5 on
183 caps, or 1/0/5 on 101. Not "a lot" more: for that the generator would have to lay clues out for hard steps on
purpose, which it does not. When no try holds the bar within 30 seconds, the hardest Master found is taken and named
Master.

In code Extreme is a sixth tier asked of the generator (`EXTREME` in `classify.js`); a rating still has five, and the
level carries `tier: 5` and `extreme: true`. Only Endless offers it, as the last stop of its difficulty bar (out of the
range until it is pulled there; until December 2026 it was in "Play custom"; not the editor's Generate, not the server): the level stays on the device and counts as a Master.
The golden levels did not change: tiers 1 to 5 are made as before.

