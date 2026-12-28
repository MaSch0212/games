# Hive's difficulty: where it stands

A living document for the work on Hive's difficulty that began on 2026-12-21. It holds what the owner wants, the
rules as they are now, every round of play-testing with its results, and the decisions still open.

**Keeping it current.** After a round of verdicts or a change to the rating, the generator or the campaign:

- add the round or finding to "Findings" with its date (raw results in, not only the conclusion);
- bring "Where it stands" and "Open decisions" up to date, and strike what was decided by moving it to "Decided";
- keep the mechanics in `docs/hive-generator.md` (the grades, the windows, what was measured): this document says
  what is true and why it was chosen, that one how it works.

## What the owner wants

Said on 2026-12-21, as "not a strict guideline":

| Tier | The owner's words, in short |
|---|---|
| Easy | solvable by beginners: one clue leads to honey |
| Medium | a bit harder: some honey needs two clues combined, but only obvious ones |
| Hard | complicated reasoning may start, limited to a couple of situations; the "exclusion" case (a 2 next to a 1 sharing two cells: one shared cell is honey, the 1's other cells are empty) may show up; can already need three clues |
| Expert | more of the complex combinations, even some combining three clues |
| Master | very hard but not unfair. There is no notes system, so nothing to count or remember at length; small counting (the honey left, deduced from about three places) is fine. Trial and error "just not too deep, maybe max of 2 or 3". A bit harder than hexcells.net's hardest |

Also theirs:

- Every tip must be useful to a human on the way to the solution; tips should teach.
- A difficulty played for the first time shows its strategies in the tutorial dialog.
- Easy and Medium are too feature-heavy when every clue is in; restrict clues on the easier tiers.
- The campaign is too hard at its start. Wanted: each clue introduced with some Easy and some moderate levels; once
  every clue is in, start again with easier levels and get harder by and by; later levels still sprinkle in easier
  ones; Master very late and very sparingly ("probably too hard for most players").
- An "Extreme" mode for Endless, harder than Master, was asked about as an idea.

## Where it stands (2026-12-22)

All of this is on `main` since 2026-12-22 (the owner checked Legacy on the dev server and said to rebase and push;
the full `pnpm check` passed on the rebased branch) and **not released**: the release is the owner's.

**The ladder.** The solver grades every step (1 to 5, 6 is off the ladder); a tier is the hardest grade a level asks
and how often. `docs/hive-generator.md`, "The ladder" and "After the second verdicts", has the windows.

| Tier | Asks at most | And |
|---|---|---|
| Easy | grade 1: one clue at a time | never the honey left |
| Medium | grade 2: two clues, one inside the other; one clue with the honey left (to 16 caps) | at least two such steps |
| Hard | grade 3: two clues that overlap, a clue that holds two others | a few such steps (`fewFor`); at least one that is not a count of the honey left; on hexagons two places of its own grade |
| Expert | grade 4: three clues that are easy to hold together (numbers on cells, or two kinds of clue with one line clue at most), wider windows | a grade 4 step and three of grade 3 and up (four on bigger boards) |
| Master | grade 5: three clues of three kinds or with two line clues among them, the honey left with three clues, the widest windows | two grade 5 steps (at most `masterMax`) and four of grade 3 and up |

**No trial** ("were this cap honey ...") on any tier since 2026-12-22: a level that needs one is off the ladder
(`beyond`), the generator makes none. Only levels made before (the campaign as it is) and players' own can ask for
one; a tip there says so in words, the guide has no card for it.

**Spacing.** From Hard on no two harder steps (grade 3 and up) come right after one another: at least three cells
decided by easier steps lie between them (`RELIEF`, `spaced`).

**Clue load.** A level whose clues are drawn (Endless without a custom pick, Medium holiday levels, the pack) keeps
what its tier carries (`featuresFor` in `core/features.js`): Easy counts and one simple kind (line clues, or the run
marks), Medium three kinds at most, Hard and up everything. Easy boards are 12 × 8 at most.

**Octagons and blocks.** A window counts 1.3 times its cells there (`WIDE`), a tier holds one step fewer of its own
grade, three clues together are a grade higher, on blocks two clues with a patch are never Medium work, and the par
is 1.6 (octagons) and 2 (blocks) times as long (`SLOWER`).

**Teaching.** A tip points at the cell that leads on (past an easy dead end, up to the level's grade; several cells
when only together they lead on), rims its clues in violet and names its technique in a note over the board, with a line on how to
think, the kinds of clue it rests on and a button to the strategy guide (seventeen worked examples, one per variation of each technique, told step by step). The first level of a difficulty opens the guide with 
techniques new on it (Master has none of its own).

**The par** is fitted to the owner's times of round 2 (one player; `par.js`).

**What uses it.** Endless, the daily and holiday levels (made by the server from the bundle), the test pack, and
since 2026-12-22 **the campaign**: all 710 levels made anew by the ladder (the finding of that day, "the campaign
made anew"), 121 Easy, 243 Medium, 228 Hard, 106 Expert and 12 Master, none with a step off the ladder.

**Not released.** Thirty-five changesets wait in `.changeset/`. A What's new entry tells players who have played Hive
of the new difficulty and the results that start over (the owner asked for it, 2026-12-22).

## The test pack

Generated levels to judge by playing: small boards to the largest, plain counts to every clue, hexagons, octagons
and blocks. Rounds 1 and 2 were fifty levels of every tier; rounds 3 and 4 are thirty: two blocks Mediums, four
Hards, twelve Experts, twelve Masters. **The owner will not test levels again** (2026-12-22: "I think the difficulty
should now be good"); the pack stays as a tool for whoever changes the ladder later.

- Play: `pnpm dev`, open `/hive/try` (dev builds only). Each level has verdict buttons (Too easy, Fits, Too hard,
  Unfair) and a note; "Copy results" gives a text table and the median seconds per step by grade. All of it is kept in
  the browser (`games.hive.pack`, the Hive save, `games.hive.timelog`).
- Make: `node tools/hive/pack.mjs` writes `web/src/hive/dev/pack.json`. **Before making it anew, raise `ROUND`** in
  that file: the ids become `pack<round>-NN`, so verdicts kept in the browser never land on other levels. Then
  `pnpm exec vitest run web/src/hive/dev web/src/hive/core/tips.test.ts`.
- The "Steps" column counts the solver's steps of grade 2 / 3 / 4 / 5 (single clues are not shown).

| Round | Made | Levels | Played |
|---|---|---|---|
| 1 | 2026-12-21, commit `b6dbfcb` (`pack.json` there) | ids `pack-NN` | 1 to 21, results below |
| 2 | 2026-12-21, commit `8f1d546` | ids `pack2-NN` | 1 to 37 (2026-12-22); 38 to 50 not played |
| 3 | 2026-12-22, commit `652a868` | ids `pack3-NN`, 30 levels | 1 to 10, 19 and 25 (2026-12-22), results below; the rest not played |
| 4 | 2026-12-22, after "Master only" for the honey left with three clues | ids `pack4-NN`; 25 levels as in round 3, new: 9, 11, 19, 20, 21 | not played, and not meant to be |

## Findings

### 2026-12-21: hexcells.net's tools

Its level checker and generator (shipped as a web worker; read in the browser, nothing copied) never use trial and
error: four techniques, each an exact count over at most three clues, with caps per difficulty on the clues and the
hidden cells a step spans. Ours rated how much hard work a level held, not what kind, and allowed trials of any
length from Hard on. This is where the ladder comes from.

Sixty-seven levels were judged by its own checker (before the changes of round 1's verdicts; repeated on 2026-12-22
with the ladder as it is, see the finding of that day):

| Our tier | Ladder generator | Old campaign |
|---|---|---|
| Easy | 10 of 10 easy | not checked |
| Medium | 10 of 10 medium | 5 of 5 medium |
| Hard | 9 medium, 1 hard | 2 hard, 2 extreme, 1 "cannot be solved without guessing" |
| Expert | 6 hard, 4 extreme | 3 extreme, 2 cannot be solved |
| Master | 7 extreme, 3 cannot be solved | 2 of 2 extreme |

So our Hard is about its upper medium, Expert its hard and extreme, Master its extreme and a little past it.

### 2026-12-21: round 1, levels 1 to 21 (the owner)

The owner's own caveat: "These were just my feelings when playing them."

| # | Tier | Cells | Size | Clues | Steps 2/3/4/5 | Result | Verdict | Note |
|---|---|---|---|---|---|---|---|---|
| 1 | Easy | hex | 8×6 | counts | 0/0/0/0 | 0 mistakes, 0:15 of 1:00 | fits | |
| 2 | Easy | hex | 10×7 | line | 0/0/0/0 | 0 mistakes, 0:42 of 1:30 | fits | |
| 3 | Easy | oct | 10×7 | line | 0/0/0/0 | 1 mistake, 0:39 of 1:15 | fits | "My mistake was because I was too fast not because the level was too hard." |
| 4 | Easy | blocks | 10×7 | counts | 0/0/0/0 | 0 mistakes, tip, par 1:35 | too hard | "The diagonals are hard to remember, especially at the start when learning, easy is not right for blocks I think. I would rate it medium" |
| 5 | Easy | hex | 12×8 | radius, together, apart | 0/0/0/0 | 0 mistakes, tip, par 2:00 | too hard | "The honey number clue is too difficult for easy. Maybe we should think about restricting some features in easier difficulties. I would rate this medium." |
| 6 | Easy | hex | 14×9 | line, patch | 0/0/0/0 | 2 mistakes, tip, par 3:40 | too hard | "There is too much going on for easy. This level was medium I would rate it that." |
| 7 | Medium | hex | 10×7 | counts | 2/0/0/0 | 0 mistakes, 0:36 of 1:35 | fits | "I think when playing a new difficulty for the first time the strategies should be shown in the tutorial dialog" |
| 8 | Medium | hex | 12×8 | line | 2/0/0/0 | 0 mistakes, tip, par 1:55 | fits | |
| 9 | Medium | hex | 12×8 | together, apart | 2/0/0/0 | 0 mistakes, 0:50 of 2:05 | fits | |
| 10 | Medium | oct | 12×8 | line, radius | 2/0/0/0 | 0 mistakes, 2:49 of 1:50 | too hard | "I would have rated this hard" |
| 11 | Medium | blocks | 12×8 | line | 2/0/0/0 | 1 mistake, 5:18 of 3:20 | too hard | "Hard" |
| 12 | Medium | hex | 14×9 | radius, hidden | 2/0/0/0 | 1 mistake, tip, par 3:05 | fits | |
| 13 | Medium | hex | 14×9 | line, patch | 2/0/0/0 | 0 mistakes, 2:08 of 3:10 | fits | |
| 14 | Medium | hex | 16×10 | line, lineRun, hole | 2/0/0/0 | 0 mistakes, 1:06 of 1:45 | fits | |
| 15 | Medium | oct | 14×9 | all | 2/0/0/0 | 0 mistakes, 3:41 of 2:55 | too hard | "Hard" |
| 16 | Medium | blocks | 14×9 | together, apart, patch | 2/0/0/0 | 1 mistake, tip, par 3:00 | too hard | "Hard" |
| 17 | Hard | hex | 12×8 | counts | 2/1/0/0 | 0 mistakes, tip, par 3:10 | fits | |
| 18 | Hard | hex | 14×9 | line | 1/2/0/0 | 0 mistakes, tip, par 3:00 | fits | |
| 19 | Hard | hex | 14×9 | together, apart, hidden | 2/1/0/0 | 2 mistakes, 1:34 of 3:15 | too easy | "I think if the player knows about the strategy to use the left honey count, this one is too easy. I guess introducing this on Medium make sense." |
| 20 | Hard | hex | 16×10 | radius, line | 4/2/0/0 | 0 mistakes, tip, par 5:50 | fits | |
| 21 | Hard | hex | 18×10 | line, lineRun, hole | 2/3/0/0 | 0 mistakes, tip, par 6:05 | fits | "The end was quite tricky. I cannot decide whether is should be hard or expert." |

Seconds between reveals, by the grade of the step (per cell, which understates a step: its first cell takes the
thinking, the rest follow at once; the page reports per step since): grade 1, 849 cells, median 1.0 s; grade 2, 76
cells, 2.1 s; grade 3, 33 cells, 1.6 s.

What it says:

- **The step grades hold on hexagons.** Twelve hexagon levels with one or two kinds of clue: eleven fit, one too easy.
- **Level 19 was Hard only by a count of the honey left** (checked: its one grade 3 step was `count`; the same for
  22, 25 and 26, not played).
- **Easy carried too much**: level 5 the radius count (taken to be the "honey number clue": one clue, 18 cells to
  scan), level 6 a 14 × 9 board with lines and patches.
- **Octagons and blocks played a tier harder**: five of six. Their Mediums took 1.3 to 1.6 times the par; hexagon
  levels a quarter to two thirds of it. Six levels, played by someone new to these cells.
- **A tip was used on 10 of the 21**, on four of the five Hards. "Fits" there means Hard is real work.
- **Hexagon pars on Easy and Medium look about twice too long** (the owner's hunch of 2026-12-20).

What was changed for it (commit `8f1d546`; details in `docs/hive-generator.md`, "After the first verdicts"): the
honey left on Medium, a Hard needs a real step of its grade, the clue load per tier, the relief for octagons and
blocks, the pack's round 2. And the first-contact technique cards (commit `69843e5`).

### 2026-12-22: a tip's clues could not be told from the cells they count (the owner, round 2, level 32)

A "Three clues" tip rested on two line clues and the 3 beside the ringed cell. The owner saw the two line clues and
could not tell "which other clue it means": the board outlined every cell the three clues count, so eleven open
numbers along the two lines and around the 3 glowed exactly like the 3 itself.

Changed: a tip's clues are rimmed in violet (a count or honey count on its cell, a line clue's tab, a patch's badge,
the honey-left sign); of the cells they count only the caps and the honey already found are lit and outlined, an open
empty cell is dimmed like the rest of the board (its number says nothing about the clue); and the note ends with what
is rimmed, by kind ("Rimmed in violet: 1 number, 2 line clues."). A clue the player taps still lights every cell it
counts.

Two tries were wrong first, both seen by the owner within minutes: the rim in the tip's blue ("the ring around the
tip's cell is already blue"), and open counted cells left bright but without their outline ("a bit broken"). The
ring's blue stays the cell's alone.

### 2026-12-22: the tip's words did not lead to the answer (the owner, round 2, level 32)

The same tip, once its three clues were plain to see: "I still do not get how to determine whether the tip is honey
or not." The line under "Three clues" says to start with the clue that has the fewest caps and pass on what one
learns. That gets as far as "one of the ringed cell and the cap above it" (the line clue 2) and "one of the ringed
cell and the cap above the 3" (the 3), and never says what decides between the two outcomes: the third clue counts
both of those caps and cannot have both empty (the line 5 needs three of its four caps).

What explained it, for the rewrite: two of the clues each tie the ringed cell to one other cap, so those two caps are
alike (both honey or both empty); the third clue counts both and rules one case out.

The owner on the texts as a whole: the strategy guide's and the tutorial's texts "are not optimal right now" and
"need to be more clear"; they want to go through them together later. Until then they stay as they are.

### 2026-12-22: a tip that leads nowhere (the owner, round 2)

The owner: "sometimes the tips are giving me tips that does not give more clues", once a honey cell "that did not
help anywhere", once a "?". They had taken it that a tip only shows a cell which, once opened, shows a new clue or
helps to find something else.

It was not so. `findTip` took the solver's next step (the easiest there is) and only among that step's cells
preferred the one that leads on. That preference did not work as meant: `leads` counted, for every candidate alike,
the cells the solver reaches through its own decisions within the step (on the pack's first level each of five
candidates "led to" the same five cells), so the first candidate won. It also judged a single cell, where a player
applies the whole clue.

Changed the same day (`leading` in `core/tips.js`): of everything that can be worked out at the easiest grade (a
harder step holds every cell its grade settles, so the choice is among all of them) the tip takes, in this order,
the cell that itself opens the most, the cell whose clue applied in full opens the most, a cell that shows a number,
the one resting on fewer clues. "Opens" = cells that one clue in view then settles and none did before.

Measured with `node tools/hive/tip-leads.mjs` on round 2's 50 levels, a tip at every move, its clue applied in full;
"leads nowhere" = no cell can then be worked out from one clue in view that could not before:

| | Tips | Lead nowhere | where another clue did lead on: before | after |
|---|---|---|---|---|
| One clue | 1730 | 583 | 294 of 615 | 0 |
| A harder step | 289 | 85 | 2 of 87 | 0 |

The misses are gone; the tips that lead nowhere are not, and cannot all be. A tip at every move takes each leftover
cell in the end (every honey gets marked at some point), which is not how a player asks. And "leads nowhere" is
narrow: a number that settles nothing by itself may still be half of a pair.

What a player could still meet then: a tip on honey or a "?" that opens nothing, when no cell at the easiest grade
does better. Mostly that is an easy cell they overlooked while stuck on a harder step somewhere else.

**Passing over it** (the owner the same day: "Yes, skip it"). When no cell of the easiest step is followed by a
single clue, the tip looks up the ladder for a step that is, and takes the lowest grade that has one (`rungsAbove`).
Three things keep it honest:

- The harder step is worked out from the clues as they stand (`peek` on the solver: a grade's sets of clues against
  the board, the easy cells not applied first), so the clues the tip rims are all it takes.
- No higher than the level's own grade (`findTip`'s `top`, the tier): the first try had no such limit and showed a
  three-clue step on a Medium (pack level 7) because its two-clue steps opened nothing. An Easy never looks up.
- No trials.

**"Leads nowhere" was too narrow** (the owner the same day: how can a Medium be without a way on, when its levels
never ask for more than two clues?). It was not without one. On pack level 7 three honey cells were each settled by
one clue, and no single clue settled anything new once they were marked; but with one of them marked, two clues
together did (one inside the other). The measure looked one move ahead and only for single clues. And the three-clue
step the first try had shown was that honey cell and the two-clue step folded into one: more can be worked out on a
board than its level asks for, which is why nothing a tip shows goes above the level's grade.

The owner then: count a harder next step as leading on, "but the tips should prefer single-clue steps still, so
after a tip was solved the level can continue faster which is less frustrating, but if there is not such case, then
I would rather have a tip that leads onward even if the next step is hard as well". So `findTip` takes the first
that applies:

1. Of the easiest step, a cell that a single clue follows.
2. A harder step (up to the level's grade, lowest first) that a single clue follows.
3. A cell that makes a harder step possible, or an easier way to a cell than there was (`onward`, `newAt`): of the
   easiest step first, then of the harder ones.
4. The best cell of the easiest step, though nothing follows from it.

2 comes before 3: a harder step that flows on is shown before an easy cell that only leads to another harder step.
Asked which of the two, the owner: "Harder step first".

What follows a tip, measured with `node tools/hive/tip-leads.mjs` (round 2's 50 levels, a tip at every move, its
clues applied in full, `top` = the tier; the tool works it out apart from `findTip`):

| | Tips | |
|---|---|---|
| A single clue follows | 1375 | 71 % |
| Only a harder step up to the level's grade | 215 | 11 % |
| Nothing | 352 | 18 % |
| Of the last two: another tip there was to give did better | 0 | |

211 of the 1942 tips pass over an easier step. "Nothing" is what a walk leaves over (each leftover honey is tipped in
the end), and what only a trial or a step above the level's grade follows. A tip takes 3.5 ms on average and 70 ms
at worst (237 cells, where it looks at every clue of the board for what it makes possible).

**Not only at a level's end** (the owner asked). Of the 352 tips that nothing follows, 111 fall in a level's closing
run (nothing follows any tip after them either: the leftovers) and 241 before it, on 40 of the 50 levels. What the
next tip that does lead on was, for those 241:

| Next tip that leads on | Tips before it that nothing follows | What it is |
|---|---|---|
| One clue | 168 | several easy cells are needed together: none leads on alone, the last of them does |
| A harder step | 25 | the same before a harder step, or a harder step that itself leads nowhere |
| A trial (Master) | 48 | a tip does not look ahead to trials |

So the common case in the middle of a level is two or three cells, each settled by its own clue, that only together
let something follow (on pack level 11 the third to fifth tip). A player stuck there has overlooked all of them and
got them one tip at a time.

**Shown together** (the owner the same day: "Show them together"). When no cell of the easiest step leads on and
that step is single clues, the tip is the fewest of its cells that lead on together (`together` in `core/tips.js`:
whole clues left out first, then single cells, from either end; at most `TIP_CELLS` = 4, else it is no tip of
several). It comes in two places in `findTip`'s order: right after a single cell that a single clue follows (cells a
single clue follows together: it is all easy, on an Easy too), and last before giving up (cells that together make a
harder step possible). The tip carries `cells` (each with its own clues and technique); the board rings them all
and rims every clue, the note says "Several caps at once", and it uses one tip. Opening one of them leaves the tip
standing for the rest, with their clues only.

Measured again: 118 of 1857 tips are of several cells; a single clue follows 1380, only a harder step 195, nothing
282 (352 before), both "missed" columns 0. Of the 282, 137 fall in a level's closing run and 145 before it (241
before): 61 of those before a trial on Master, the rest mostly where it takes more than four cells. A tip takes
3.9 ms on average, 125 ms at worst (237 cells).

Two mistakes on the way, both caught by the tool disagreeing with `findTip`: the other cells a harder step settles
with the tip's cell counted as its follow-up (one clue settles them once the cell is open, but they are the same
deduction); and "all the easy cells together make a step possible" came before a harder step that does so by itself.

### 2026-12-22: a counting tip with three clues was not understood (the owner, round 2, level 37, Expert)

"I do not understand this tip": the ringed cell was a small square that none of the three rimmed clues counts (two
line clues and a 5, far apart, sharing no cap). It was a `count` step: the three clues need 1, 2 and 2 of the honey
under their own caps, 10 honey were left, so the other 5 lie under the 5 caps none of them counts, the ringed one
among them. 14 caps were left.

Changed at once, on the owner's idea ("all closed caps ... shown lighter when the count is highlighted"): a tip
that counts the honey left keeps every cap bright, those outside its clues without an outline, so "the rest" can be
seen and counted.

Two things for later. The tip does not say that the ringed cell is outside its clues on purpose, nor the sum; the
honey-left sign is rimmed, but it stands in a corner far from the board (and was outside the owner's screenshot).
And whether this is an Expert step at all: three clues and the honey left over 14 caps is a sum of four numbers
against what the owner asked of Master ("small counting, honey left from about three places").

### 2026-12-22: round 2, levels 1 to 37 (the owner)

Played: all Easy, Medium and Hard, nine of twelve Expert, no Master. "I did not touch master, as expert was already
very difficult, so my guess is that master will just be unreasonable to solve, especially with the trials strategy.
I think I know now why Hexcells fully dropped it."

| # | Tier | Board | Clues | Steps 2/3/4/5 | Result (of par) | Verdict | The owner's note |
|---|---|---|---|---|---|---|---|
| 1 | Easy | hex 8×6 | counts | 0/0/0/0 | 0:13 of 1:00 | fits | |
| 2 | Easy | hex 10×7 | line | 0/0/0/0 | 0:37 of 1:30 | fits | |
| 3 | Easy | oct 10×7 | line | 0/0/0/0 | 0:40 of 1:45 | fits | |
| 4 | Easy | blocks 10×7 | counts | 0/0/0/0 | 0:50 of 2:15 | fits | |
| 5 | Easy | hex 12×8 | together, apart | 0/0/0/0 | 0:49 of 1:55 | fits | |
| 6 | Easy | oct 12×8 | counts | 0/0/0/0 | 0:36 of 2:05 | fits | |
| 7 | Medium | hex 10×7 | counts | 2/0/0/0 | 0:27 of 1:40 | fits | |
| 8 | Medium | hex 12×8 | line | 2/0/0/0 | 0:42 of 2:10 | fits | |
| 9 | Medium | hex 12×8 | together, apart | 2/0/0/0 | 0:27 of 1:45 | fits | |
| 10 | Medium | oct 12×8 | radius, line | 4/0/0/0 | 1 mistake, 1:17 of 3:10 | fits | |
| 11 | Medium | blocks 12×8 | line | 3/0/0/0 | 1 mistake, 3:35 of 4:15 | fits | "Fits barely, maybe a little to hard idk" |
| 12 | Medium | hex 14×9 | hidden, radius | 3/0/0/0 | 1 mistake, 3:55 of 3:30 | fits | "A little on the harder side, but I think this still fits medium" |
| 13 | Medium | hex 14×9 | line, patch | 3/0/0/0 | 1:48 of 3:00 | fits | |
| 14 | Medium | hex 16×10 | line, lineRun, hole | 2/0/0/0 | 0:53 of 2:05 | fits | |
| 15 | Medium | oct 14×9 | hidden, line, patch | 2/0/0/0 | 2:38 of 4:00 | fits | |
| 16 | Medium | blocks 14×9 | together, apart, patch | 3/0/0/0 | 4:00 of 4:30 | **too hard** | "I needed to count multiple patches and comb clues to get to the solution. I think this was too hard and should be in hard." |
| 17 | Hard | hex 12×8 | counts | 1/2/0/0 | 2:23 of 2:55 | fits | |
| 18 | Hard | hex 14×9 | line | 1/2/0/0 | 2:47 of 3:00 | fits | |
| 19 | Hard | hex 14×9 | together, apart, hidden | 2/1/0/0 | 1 mistake, 3:29 of 3:45 | fits | |
| 20 | Hard | hex 16×10 | radius, line | 4/2/0/0 | 1 mistake, a tip | fits | "Harder end of hard, maybe a bit too hard, not sure." |
| 21 | Hard | hex 18×10 | line, lineRun, hole | 2/3/0/0 | a tip | fits | |
| 22 | Hard | hex 18×10 | patch, hidden | 2/1/0/0 | 1:15 of 3:00 | **too easy** | |
| 23 | Hard | hex 20×11 | everything | 3/3/0/0 | a tip | fits | |
| 24 | Hard | oct 14×9 | line | 3/1/0/0 | 2:10 of 4:00 | fits | "Maybe slightly too easy?" |
| 25 | Hard | oct 18×10 | everything | 3/1/0/0 | 9:10 of 6:00 | fits | |
| 26 | Hard | blocks 14×9 | radius | 3/1/0/0 | 3:12 of 3:05 | fits | |
| 27 | Hard | blocks 18×10 | everything | 2/1/0/0 | 1 mistake, 3:58 of 5:15 | fits | |
| 28 | Hard | hex 24×13 | line, together, apart | 2/1/0/0 | 2:07 of 3:35 | fits | |
| 29 | Expert | hex 14×9 | counts | 1/2/2/0 | 2:13 of 4:35 | **too easy** | |
| 30 | Expert | hex 16×10 | line, radius | 0/2/2/0 | 2 mistakes, a tip | fits | |
| 31 | Expert | hex 18×10 | together, apart, hidden | 0/4/1/0 | a tip | fits | |
| 32 | Expert | hex 20×11 | line, lineRun, hole | 0/3/1/0 | 1 mistake, a tip | **too hard** | "The line 5, line 2, comb 3 combination was very hard to solve even with a tip. Maybe it just needs some more strategy variations so the tip can better explain it." |
| 33 | Expert | hex 22×12 | everything | 2/3/1/0 | a tip | fits | |
| 34 | Expert | hex 22×12 | patch, line | 3/2/2/0 | a tip | **too hard** | "Maybe the 3 clues combines with the total was a bit much at the end for expert." |
| 35 | Expert | hex 26×14 | everything | 2/4/1/0 | 2 mistakes, a tip | **too hard** | "I think the 3-clue steps that span 3 different clue types should be on master. It is quite hard to see the overlaps for those. Maybe have only 2 types be involved max in expert and open it up on master." |
| 36 | Expert | oct 18×10 | line, radius | 0/2/2/0 | 1 mistake, a tip | **too hard** | |
| 37 | Expert | oct 22×12 | everything | 5/2/3/0 | 1 mistake, a tip, 16:00 | **too hard** | "The end was way too hard and also the rest was quite a bit to difficult for expert. I think now that maybe master should not inlcude the trials clues. This now is already very hard to solve." |

38 to 50 not played (three Expert, all ten Master). Time per step, tipped steps left out: grade 1, 127 steps, median
7.4 s; grade 2, 65 steps, 8.6 s; grade 3, 35 steps, 18.8 s; grade 4, 7 steps, 39.5 s.

**Easy, Medium and Hard hold.** 26 of 28 fit. Round 1's complaints are gone: the octagon Mediums fit (10, 15), no
Easy felt like a Medium, no Hard was a count of the honey left. What is left:

- Blocks on Medium: 16 too hard (a patch with a run-marked count, and a patch with the honey left), 11 "barely".
  Their times are 0.84 and 0.89 of the par, the hexagon Mediums' 0.32, the octagons' 0.41 and 0.66.
- 22 too easy: the only hexagon Hard with a single *place* of grade 3, one set of clues to find (19 and 28 have one
  grade 3 step too, but with two places in it; the others two steps or more). Octagon and block Hards with one place
  fit (24 "maybe slightly too easy"). (First written here as "a single grade 3 step": 19 and 28 showed that wrong.)

**Expert does not hold.** Of nine played, five too hard, one too easy, and a tip on eight. What their grade 3 and 4
steps are (the solver on each level, up to its grade):

| # | Verdict | Grade 4 steps | |
|---|---|---|---|
| 29 | too easy | three counts; three counts and the honey left | counts only |
| 30 | fits (2 mistakes, tip) | radius + line + count; line + line + count | |
| 31 | fits (tip) | three counts and the honey left | |
| 33 | fits (tip) | a wide pair (line + patch) | no three-clue step of grade 4 |
| 32 | too hard | line + line + count | the tip of that step was the one not understood |
| 34 | too hard | three lines and the honey left, twice | |
| 35 | too hard | radius + line + count | three kinds |
| 36 | too hard | line + count + count, twice | octagons |
| 37 | too hard | line + patch + count twice; radius + line + line; line + line + count; two lines, a count and the honey left three times | octagons; nine sets of clues of grade 4 in three steps |

Reading (mine): three numbers on cells are no trouble, with the honey left or without (29 too easy, 31 fits). What
is hard is a third clue that is a **line** (its caps lie far from the others; 32, 34, 36, 37, and 30 only with two
mistakes and a tip), three **kinds** of clue in one step (35, 37; the owner's own rule: "only 2 types ... max in
expert"), three clues **with the honey left** when lines are among them (34, 37), and all of it on **octagons** (36
with nothing but two-kind steps). One grade "three clues" is too coarse.

**Master and trials.** The owner did not play Master and doubts trials belong in it at all. Taken with the above:
what Expert asks now is about what Master should ask, and what Master asks now (trials) is the "Extreme" discussed
for Endless.

**Times.** Played time over par, without a tip: Easy 0.2 to 0.4; Medium hexagons 0.3 (0.26 to 0.6, one 1.1),
octagons 0.4 and 0.7, blocks 0.85; Hard hexagons 0.8 (0.4 to 0.9), octagons 0.5 and 1.5, blocks 1.0 and 0.8. The
par assumes a two-clue step costs 7 s more than a one-clue step; measured it is about 1 s more (8.6 against 7.4),
grade 3 about 11 s more (14 assumed), grade 4 about 32 s more (30 assumed, seven steps only). So Easy and Medium
pars are two to three times too long, Hard's about right.

### 2026-12-22: after round 2, decided and done

Proposed from the reading above: Master without trials; Expert's three-clue steps only of numbers on cells or of two
kinds with one line clue at most; three clues a grade higher on octagons and blocks; a hexagon Hard with two places
of its own grade; on blocks no pair with a patch on Medium; the par from the times; a round 3 for Expert and Master.

The owner (2026-12-22): "I agree with your findings. I think dropping trials all together is a good idea, even on
extreme mode in endless. Extreme can just have a lof of 3-type-clues and other harder clues which should be capped on
master. I think it is not very fun to be stuck on one move just to move on to another move where players get stuck
again. Not sure if there is a way to change the generator to try to space out the harder clues a bit more to make it
more fun. Apply those changes now."

All of it is in (`docs/hive-generator.md`, "After the second verdicts", has the table of what changed where, and the
measurements). What came out of doing it:

- **The new grades fit the verdicts.** Round 2's pack rated anew: the five Experts found too hard and level 30
  (two mistakes and a tip, "fits") are Master; 29, 31 and 33 stay Expert; 16 is a Hard; all ten Masters need a trial
  and are off the ladder.
- **Spacing can be built in.** 22 of round 2's 34 Hard to Master levels had harder steps back to back (every Master,
  up to five pairs). Thinning now refuses to bring two together; no tier allows it. Round 3's levels have none.
- **Hard steps of a tier's own grade are rare finds.** A single try of the generator is quick (0.1 to 0.2 s) but
  gives an Expert or Master with enough hard steps only now and then, before the change as after it; steering the
  generator toward them did not help (three ways tried, see the generator document). So the floors were set to what
  the verdicts call an Expert and a Master: an Expert a grade 4 step and three or four of grade 3 and up, a Master
  two grade 5 steps and four or five. The Experts the owner found too hard held just that.
- **A Master needs line clues** (or patches with other kinds): without them nothing is hard to hold together, and a
  Master of counts, run marks and honey counts mostly comes out with one grade 5 step. Endless with such a pick
  gives the nearest level, as before.
- **Blocks are slow rather than hard**: about twice a hexagon level's time on Medium and Hard. The par has it now.

### 2026-12-22: a mistake said nothing about why (the owner)

"Currently when getting something wrong, the cell you clicked shakes, but the player cannot be sure why it did not
work, so I think it would be good to highlight the conflicting clues with that move in red. I would say keep that red
hint until they click on another cell or they click a button that appear to hide it. Similar note as with tips."

Built that day: after a mistake the cap is ringed in red, the clues the move went against are rimmed in red (drawn
as a tip's are, in the colour of a mistake) and a note says what the cap holds and why, with Hide and, where the
guide has a card for it, "How it works". It stays until the next move or Hide, shows in a tip's place and gives the
tip back after. It costs nothing (the mistake is counted as before).

Which clues (`explain` in `core/tips.js`), the easiest reason first, only from what is in view:

1. one clue that the wrong answer breaks by itself (it has all its honey, it needs every cap, its run mark, the
   honey left);
2. the ladder's sets of clues from the board as it stands, lowest grade first, as a tip would name them;
3. the clues that break when single clues are followed from the wrong answer, four at most. This is a trial, used
   to explain a move and never asked of the player;
4. none: "No clue in view says so by itself yet: other caps come first." That is a guess, or a cap that other caps
   have to be worked out for first.

Measured on round 3's pack: on the cell of every tip along every level (the caps a player is working on) there is a
reason of four clues at most, all in view (a test holds that). Of caps taken across the board, most have none: they
are not settled yet. An explanation takes 1 ms on average, 17 ms at most.

Pim keeps his shocked face for as long as the explanation shows (the owner, the same day; it lasted 0.7 s).

Open: the cap's ring and the clues' rims are the same red (with tips the owner wanted two colours); here the cap is
the one just pressed. And the note's lines are new texts for the review of the texts (open decision 7).

### 2026-12-22: round 3, twelve of thirty levels (the owner)

"I am over playing this for now, just played a couple and they looked good." Every level played fits: both blocks
Mediums, the four Hards, four of twelve Experts, two of twelve Masters (the smallest and the largest). The first
round with Expert and Master judged as fitting.

| # | Tier | Board | Clues | Steps 2/3/4/5 | Result (of par) | Verdict | The owner's note |
|---|---|---|---|---|---|---|---|
| 1 | Medium | blocks 12×8 | line | 2/0/0/0 | 2 mistakes, 4:45 of 3:45 | fits | "I took longer but maybe only because I have mostly experience with hexgons and blocks are very different. I think medium fits here as there was no real blocker, I just did some stupid mistakes due to the shapes." |
| 2 | Medium | blocks 14×9 | together, apart, patch | 3/0/0/0 | 2 mistakes, 3:13 of 5:10 | fits | "Again difficulty good, I just messed up on the shapes. I always forget about the diagonals on blocks." |
| 3 | Hard | hex 14×9 | line | 2/2/0/0 | 3:13 of 3:35 | fits | |
| 4 | Hard | hex 18×10 | patch, hidden | 1/2/0/0 | 1:37 of 3:25 | fits | "Not sure if a little to easy, might just be because I get better the more levels I play (already played aron 50 now in the test packs). I think it fits." |
| 5 | Hard | hex 20×11 | all | 3/1/0/0 | 2:47 of 3:25 | fits | |
| 6 | Hard | blocks 18×10 | all | 2/1/0/0 | 1:24 of 5:15 | fits | |
| 7 | Expert | hex 16×10 | counts | 0/2/1/0 | 1 mistake, 4:21 of 5:05 | fits | |
| 8 | Expert | hex 16×10 | line, radius | 2/1/2/0 | 1 mistake, a tip, of 5:40 | fits | |
| 9 | Expert | hex 18×10 | together, apart, hidden | 0/1/2/0 | 1 mistake, 2:10 of 5:50 | fits | |
| 10 | Expert | hex 20×11 | line, lineRun, hole | 1/2/1/0 | 4:32 of 4:40 | fits | |
| 19 | Master | hex 16×10 | line | 0/2/0/2 | 1 mistake, a tip, of 6:50 | fits | |
| 25 | Master | hex 33×17 | all | 4/2/1/2 | 3 mistakes, a tip, of 12:25 | fits | "Really really tricky, but it is master, it was never unfair and the tips were always understandable." |

Not played: Experts 11 to 18 (the octagon and block ones among them), Masters 20 to 24 and 26 to 30.

Seconds per step, median: grade 1 7.0 (55 steps), grade 2 5.1 (20), grade 3 18.2 (16), grade 4 14.5 (5), grade 5
96.9 (2).

What it says:

- **Dropping trials and spacing the harder steps did what was wanted.** Expert had five of nine "too hard" in round
  2; here four of four fit, and Master, not touched in round 2, is "really really tricky ... never unfair".
- **The tips hold on Master** ("always understandable"), the tier where round 2's level 37 had a tip that was not.
- **Blocks: the mistakes are the shapes, not the logic** (the diagonals, both Mediums). This is open decision 5 (a
  press on a clue that lights the cells it counts), not a matter of the rating.
- **The par.** Time of par: 0.27 to 0.97 on hexagons and the blocks Hard, 1.27 on the first blocks Medium (two
  mistakes). The blocks Hard at 0.27 and the Expert 9 at 0.37 are generous; nothing was above par but that one
  blocks level. Left as it is: ten times, one player.
- **Grade 5 took 97 s** against grade 4's 15 s and the par's 60 s for it (`STEP`), on two steps, both with a tip
  used. Too few to refit; to be watched when more Masters are played.
- Hard 4 "a little to easy" with the owner's own doubt (fifty levels of practice): no change.

Open after it: the octagon and block Experts and Masters are not judged by play at all (three clues are a grade
higher there by rule, not by a verdict).

### 2026-12-22: hexcells.net's checker again (the owner: "one last sanity check")

The owner asked whether our generator can make a level that hexcells.net deems unsolvable, and how its classifier
rates ours now. 245 fresh hexagon levels without patches (blocks, octagons and patches it does not have), six clue
mixes from plain counts to every clue, 10 × 7 to 30 × 15 (its level text holds no bigger board), judged by its own
checker in its page. Nothing was sent anywhere: the checker runs in the browser.

| Ours | Levels | hexcells.net's verdict |
|---|---|---|
| Easy | 12 | 12 easy |
| Medium | 12 | 12 medium |
| Hard | 12 | 12 medium |
| Expert | 60 | 5 medium, 41 hard, 14 extreme |
| Master | 89 | 24 hard, 64 extreme, 1 "cannot be solved without guessing" |

Every level is a level by its rules (no clue or mark of ours means something else there), and **one of 245 it could
not solve**: a Master whose last fifteen caps need the honey left counted against three clues.

**Its caps**, read again in its checker (a pasted level gets the hardest technique it needs; the shares of harder
cells are only asked of levels it generates):

| Theirs | Clues together | Hidden cells they span | The blue left with | once this few are hidden |
|---|---|---|---|---|
| easy | 1 | | 1 clue, apart | 8 |
| medium | 2 | 10 | 2 clues, apart | 12 |
| hard | 3 | 14 | 2 clues | 16 |
| extreme | 3 | 20 | 2 clues | 24 |

What its own ladder cannot do it tries once more with a search one cell deep, and calls the level "extreme" when
that solves it. That is a trial.

**Where ours goes past its ladder:**

1. **The honey left with three clues** (`count`; ours: only three clues that share no cap, grade 4 to 14 caps
   when all three are numbers on cells, else grade 5, to 24 caps). Theirs counts the blue left with two clues at
   most. Of the 149 Experts and
   Masters, 77 have such a step (14 of 60 Experts, 63 of 89 Masters). Every one of them is "extreme" there or the one
   it could not solve; of the 72 without it, 70 are medium or hard. So it passes them by its one-cell search, not by
   its ladder: for hexcells.net this step is beyond what a player is asked to see.
2. Windows over 20 cells: `inside` to 24 (grade 4) and `holds` to 24 (grade 5). Not seen to matter: no level
   without the step above failed, two Masters without it were "extreme".

The other way round theirs takes three clues in windows to 20, ours to 18.

**How the two classifiers compare now:**

- Easy and Medium are the same tier in both (24 of 24).
- Our Hard is still its medium: it does not tell two clues that overlap from one inside the other, ours does (the
  owner's "exclusion" is Hard). The split between our Medium and Hard is ours alone.
- Our Expert is its hard (41 of 60), extreme where the honey is counted against three clues.
- A quarter of our Masters (24 of 89) are its hard: since round 2 three clues of three kinds or with two line clues
  are Master by what they are, in any window; theirs grades by how many clues and how many cells, never by kind.
  The rest are its extreme, nearly all by the count with three clues.
- Against the first check (2026-12-21): Master had 3 of 10 it could not solve (grade 5 `three` steps and trials),
  now 1 of 89.

**In play so far:** round 3's Master 19 has such a count (three clues at ten caps); the owner solved it with a tip
and judged it fitting. The pack's 18, 20, 22, 23, 24 and 27 have one too, not played. The owner's wish for Master
names it ("the honey left, deduced from about three places").

**Decided by the owner that day: "Master only".** The step is grade 5 whatever the three clues are (it was Expert's
to 14 caps when all three were numbers on cells). After it the generator hits as before (Hard 59 of 60, Expert 48,
Master 34), and the pack was made anew as round 4. So hexcells.net's ladder now covers everything ours asks up to
Expert but windows over 20 cells; Master goes past it by this one step, on purpose.

How it was run, for the next time: generate levels (`generate` with a tier, hexagons, no `patch`), write each as
its level text (a grid of 33 × 33 two-character cells; a cell at our column x, row y sits at column x + 2, row
2y + (x odd ? 1 : 0) + 2; a line clue's marker one step behind its first cell), hand the text to its worker, read
the verdict. The scripts were scratch and are not in the repository.

### 2026-12-22: the guide explains too little (the owner, going over the open decisions)

On the campaign's shape (open decision 1 as proposed): "yes, sounds good". Then: "let's go over the techniques
again. I think the techniques have veriations in between them, so I think they should be explained in more detail.
Also the texts and animations do not clearly explain it, at least not well enough to immediately understand them. I
guess some arrows and step-by-step explanations for the example would be good."

The guide today: eight cards, one small board each, played as a tip shows it (clues lit, the cell ringed, then
opened, in a loop) under one paragraph. Each card shows one variation only.

Which variations levels ask for (120 generated levels of every tier, the sets of clues behind each step):

| Technique | Variations, share of its steps | The card shows |
|---|---|---|
| One clue | needs every cap: honey (66 %); has all its honey: empty (29 %); a 0 (5 %). On numbers, line clues, honey counts, patches | the 0 |
| Together and apart | honey only (53 %), empty only (7 %), both at once (40 %); `{n}` and `-n-` about equally; on lines 16 % | `{3}` of four caps |
| Honey left | none left (75 %); every cap left is honey (25 %) | none left |
| One inside another | same number: the rest is empty (58 %); the difference fills the rest: honey (42 %) | same number |
| Counting the rest | with one, two or three clues (39 %, 35 %, 27 %); the rest empty (48 %) or all honey (50 %) | one clue, rest empty |
| Shared caps | both own sides settled, one honey and one empty (85 %); one side only (8 %); the shared caps themselves (7 %) | both sides |
| One holds two | used up: rest empty; needs more: rest honey (rare either way: 2 steps in 120 levels) | used up |
| Three clues | a chain (44 %); all three around one spot (56 %); empty, honey or both | a chain |

Proposed: each card holds two or three examples, one per variation that matters, each played in numbered steps the
player pages through, one sentence per step, with the caps the sentence speaks of tinted and an arrow from the clue
to them; a tip opens the example of its own variation. Asked whether a tip should also play such steps on the
player's own board, the owner: "I think only the guide should show these detailed steps. On a tip I want players to
still work on the solution, so they need to transfer the knowledge from the guide to the level itself. This helps to
really understand the technique other than just following the tip. Tips should not just unstuck players, it should
teach. An learning works best by doing."

**Built that day.** Seventeen examples (`game/guide-scenes.js`), one per variation (`VARIANTS` in `core/tips.js`;
`tipVariant` tells which one a tip is):

| Technique | Examples |
|---|---|
| One clue | it has all its honey; it needs every cap |
| Together and apart | a run with nothing found yet; a run that has begun; apart |
| One inside another | the same number; one clue needs more |
| Honey left | none left; as many as caps |
| Counting the rest | one clue takes all that is left; the rest goes to the other caps; two clues added up (from Hard on) |
| Shared caps | two numbers; a line clue and a number |
| One holds two | two clues use it up (the mirror case is too rare for a board of its own: a sentence) |
| Three clues | a chain; all three meet |

Next goes through an example's steps before it turns to the next one. A step rims the clues it speaks of, washes
cells in the clues' colour, draws arrows from a clue to them, and rings and then opens the cells it settles; going
back shows the board as it was. The honey sign shows only on examples that count it. A last step lets the rest of
the small board follow. A tip's "How it works" opens the example of its variation.

Read on the way: "shared caps" has one real variation with plain numbers (when the bound is tight both own sides
settle; the 8 % with one side only are steps where the other side was settled by something simpler). What differs for
a player is what the clues are, so the second example is a line clue with a number. The second three-clue example
needs a short "if this cap were honey" to be told at all: three clues that all meet cannot be gone through one
after the other.

Not done with this: the tips' own lines (open decision 7) are as they were, and the tutorial's cards.

**The owner after reading it (2026-12-22):** "The tutorials look good". Three things:

- A step played while they were still reading and they missed it: every step that opens cells now has a button in
  the scene's corner that plays it again.
- "Make it clear for each technique that it not only applies to the empty cells with number, but also any other
  clue." The examples show numbers on cells but for one line clue, and German calls a clue "Zahl". Each card now has
  a line that the technique works with every kind of clue (honey counts, line clues, patches); "Together and apart"
  says that line clues can be marked too; "Honey left" has none (the sign is the clue). Not done: examples with a
  honey count or a patch.
- The dialog itself, in all three games: too small, and the row of topics wraps and takes the room from the content
  (eight techniques in three rows on a phone). A full screen on phones and a bigger dialog on tablet and desktop are
  asked for. Drawn as mockups on four screen sizes (phone portrait and landscape, tablet, desktop), for the owner to
  choose from; nothing built. The campaign waits for it. The options:
  - A: a contents screen first, then a reader that takes the whole screen (no row of topics in it).
  - B: the list of topics beside the reader on tablet and desktop; on a phone the title opens it as a sheet.
  - C: no cards: a page per technique that scrolls, every step listed, tap a step to see it on the board.
  - D, recommended: A on phones, B's list on larger screens, and there the steps already read stay in view (the ones
    not reached yet blank). An Opus 5.6 agent asked for its own options arrived at the same mix, and named what it
    costs in the viewer of that time (`Carousel.tsx`, gone since): a card's body is one block that each game's styles rearrange, so it has to be split
    into scene, title and text for one component to place the board on every screen; What's new and the editors'
    tips use the carousel too and need a plain mode; the dots are 7 px and not reachable by keyboard; a swipe
    counts any sideways move, also during a scroll.
  The owner: "D looks good". Proposed with it, drawn, not yet answered: one Help with two tabs, "How to play" (basics,
  controls, every clue met) and "Solving techniques", in place of the button under the help's cards (Crates and
  Bubbles have no second tab); a tip's "How it works" opens its example directly as today. What opens by itself (a
  new clue; the techniques new on a difficulty) has no contents and no tabs, only the new cards, counted in the
  header; the new clue's ends in "Got it" with nothing to close early, the techniques' keeps its × (New on Medium is
  seven examples).
- **Built (2026-12-22, the owner: "Yes, build it").** One viewer for all three games, `web/src/shared/HelpBook.tsx`:
  layout D as drawn, and Hive's help with the two tabs. Each game's dialog only lists its topics and cards
  (`hive/game/help-topics.tsx`, `crates/game/TutorialDialog.tsx`, `bubbles/game/HelpDialog.tsx`). The button under
  the help's cards and the hub's separate guide dialog are gone; a tip's "How it works" opens the help at its
  example, and the way back from there shows the techniques' list. `GuideDialog.tsx` is only the "New on …" view.
  What's new and the editors' tips keep the carousel. Seen in the browser at 375 × 812, 812 × 375, 820 × 1180 and
  1440 × 900 in all three games, dark and light. Found on the way: a selected row lost its colour under the
  pointer (the owner; fixed). Not changed: Escape still closes a help that opened by itself (each game's own key
  handling, as before).

- **The owner, after a run in a private window (2026-12-22), and what was built for it:**
  - *The first level did not show the techniques it needs.* Techniques went by the level's difficulty, and Easy's two
    were never shown by themselves. Now a level shows the examples of the techniques and variations it asks for
    itself (`techniquesOf`, the solver's own steps taken as a tip takes them; about 6 ms a level, 86 ms the worst of
    the 710), as far as the player has not seen them, after its new clues and in the same dialog. Seen is kept per
    example (`tech.<technique>.<example>`; the older `tech.<technique>` stands for all of them). Level 1 has eight
    cards now (three basics, four controls, one example). *(2026-12-24, the owner's choice after the UI test: only three
    short cards before the very first level: numbers, how to say honey and empty, mistakes. "One clue" comes with
    level 2, the rest stays in Help.)*
  - *Techniques not taught yet overload a new player in Help.* Help lists the techniques with an example seen, and a
    line says how many more come. A tip's "How it works" on one not taught yet adds it. Testing mode shows all.
  - *A way to skip.* What opens by itself has Skip in the corner until its last card, in all three games (the
    shared viewer). Skipped cards count as seen, so they are in Help and do not come back.
  - *A warning before a level with much that is new.* Outside the campaign (not a level of the player's own), a
    level that brings three new things or more (kinds of clue, techniques) asks first: "To the campaign" (the
    recommendation) or "Play anyway", then the cards. In Crates and Bubbles too (the owner, the same day:
    `shared/MuchNew.tsx`; they count their new features).
  - *A separator in the campaign.* Chapter headings were tried and taken out before (commit `45d43ef`: they looked
    bad and cost height). So: one thin line where the lessons end, and perhaps a small mark on a lesson's tile,
    which costs no height. Built with the campaign.

- **The campaign made anew (2026-12-22, the owner: "rebuilt the hive campaign as we discussed").**
  `core/campaign.js` is the agreed shape (open decision 1) with the lessons (decision 2):
  - *Introduction*, 65 levels, never Hard: basics (two lessons on one clue, three Easy), then Medium's techniques
    (two lessons each on one inside another, the honey left, counting the rest, then three Medium), then a chapter
    per clue (two lessons with only that clue, then Easy and Medium with every clue met so far, on small boards),
    then octagons and blocks, a chapter each (an intro of counts, then Easy, Easy, Medium).
  - *Main part*, 645 levels, every clue mixed: Easy and Medium for 28 levels, then Hard (level 98), Expert from level
    289 (41 %), Master from level 608 (the last 15 %, 12 in all, about one in eight there, the last level one of
    them); every sixth level a breather; octagons and blocks at every tenth level each, a difficulty lower. Two
    lessons per technique right before the first level of the difficulty that asks for it: shared caps and one holds
    two at 94 to 97, three clues at 287 and 288.
  - *The mix*: 17 % Easy, 34 % Medium, 32 % Hard, 15 % Expert, 2 % Master (the rough 5 % of Master did not fit
    "only in the last 15 % and one in eight there"; the rule won). Par, median / longest in minutes: 1.2 / 3.8,
    1.8 / 5.9, 3.6 / 8.7, 6.1 / 10.0, 9.6 / 17.7; over ten minutes only the four long Masters of the last twentieth.
  - *How a lesson is made*: no change to the generator. The build tries seeds on a tiny board until a level asks for
    the technique and for none taught later, preferring the variation wanted and few other harder steps
    (`lessonOff`; `techniqueSteps` in `core/tips.js` tells what a level asks for). Of generated Mediums on 7 × 5
    about 3 % ask for one inside another alone and under 1 % for the honey left; "one holds two" is the rarest (its
    two lessons took a minute of the build's two). Found: both lessons on the honey left show "none left" (no level
    with "all that is left" came up in 800 seeds), and both come with a step of one inside another, taught before.
  - *In the overview*: a lesson's tile has a violet corner (the owner chose against a bulb: it reads as a tip
    used), and one line, "All clues taught", stands where the introduction ends. Chapter headings stay out.
  - Built with `build-levels.mjs --fresh --workers 18` in two minutes; every level on its slot's difficulty. All ids
    are new (Beta): players' campaign results start over. `campaign-ids.json` pins the 575 hexagon levels again.
  - The line says "All clues taught", not "everything": the lessons on Hard's and Expert's techniques stand later,
    right before those difficulties begin (decision 2), marked on their tiles. Asked whether they should move into
    the introduction, the owner said: "Keep them there" (2026-12-22).

- **What players are told, and the server's levels made anew (2026-12-22, asked by the owner).**
  - *What's new* has an entry only for browsers that have played Hive (a Hive save with a win or a help card seen):
    the difficulty is refined, the tutorials and techniques are taught better, the results in the campaign, the daily
    challenges and the holiday levels start over (and Hive's points on the leaderboard with them), and where the old
    levels and results are (Legacy, below; first an apology for lost progress). It has a box, ticked, "Show me the
    tutorials again".
  - *Forgetting the tutorials seen* had to survive the account: the seen list only grows, every device and the server
    add theirs. So the save puts a mark in the list ("round.1") and counts a card as seen under "r1.<card>" from then
    on; the mark travels with the list, every device of the account starts over, none brings the old cards back.
    Found on the way: the server refused seen names with a dot, so the cards on techniques ("tech.…") never reached
    the account. It takes them now.
  - *The daily challenges and holiday levels already made* stayed as the old generator made them. Their ids now carry
    a make ("h2daily-…", "h2holiday-…", `MAKE` in `core/server.js`, `hiveMake` in `server/internal/daily/hive.go`):
    the server makes every level of an older make anew, today's first, then this week and the next, then the past
    days and holidays. Tried with the real generator on a scratch database: 15 days in 12 seconds.
    (First built so that the old level went out of play, kept but not active; replaced the same day by Legacy, the
    next finding.)
  - Results cannot be taken along: the levels are others.

The campaign's rebuild waited for this: the lessons per technique (open decision 2) rest on this
list.

### 2026-12-22: the old levels stay, as Legacy (the owner, before the release)

The owner: "One of my players already beat around 250 levels and I do not want to completely wipe his progress".
So nothing released is lost:

- **What Legacy is.** The campaign of the last release (v1.9.0, 710 levels), and every daily challenge and holiday
  level the server made before the rework. Each keeps the id it had, so the results on it are simply there (the save
  and the server keep results by level id). Checked against the release tag: same 710 ids in the same order, and an id
  is the hash of its comb, which a test checks for every level.
- **Where.** Challenges has a third view, Legacy: the old campaign (all open, with a pick by difficulty), the old
  daily challenges by date, the old holiday levels by holiday. The campaign is a file of its own
  (`server/internal/catalog/data/hive-legacy.json`, made by `tools/hive/build-legacy.mjs --from v1.9.0`), loaded when
  the view opens. The daily and holiday levels exist only in the server's database: it moves them to collections of
  their own when it starts (`MoveHiveLegacy`), instead of switching them off, and serves them at `/api/hive/legacy`.
- **A leaderboard of its own**: "Legacy", a switch under Hive's tab like Bubbles' Zen and Rush. Scored as Hive's
  levels; it adds into no other board, and Hive's own board counts the new levels only.
- **Rated by today's classifier** (the owner: "Make sure the difficulty rating fits the current classifier"). Of the
  710: 20 Easy, 107 Medium, 88 Hard, 48 Expert, 447 Master. They had been named 20 / 164 / 278 / 153 / 95: 195 of the
  old "Hard" and 148 of the old "Expert" are Masters by the ladder. 274 need a step off the ladder, a median of one
  per level and five at most.
- **Two marks beyond Master**, both rated Master: **Unfair** for a level that needs a trial (the owner chose that
  meaning: 274 levels), **Extreme** for one on the ladder that holds what an Extreme of Endless holds (2 levels; the
  same rule, `markOf` in `core/legacy.js`). Shown as a colour and a sign after the five pips, on Endless too.
- **One level was in both campaigns**: the second, a small fixed lesson that the same seed made twice. A level has
  one id and is in one collection, so the new campaign's second level was made again as another comb; the build now
  skips any comb the legacy campaign has.
- **The trial is a technique in the guide again**, "Trial", with a worked example (four clues in a chain), but only
  for those who meet it: its card comes up before a level that needs one, Help lists it from then on, and it is not
  counted among the techniques to come. A tip on such a step names it and rims the clues of its chain; it says to try
  the cap both ways and does not say which way fails. (The owner had dropped trials from every level made; that
  stands. This is for the levels that were made before.)
- **What's new** no longer apologises for lost progress: it says where the old levels and results are.

- **The daily streak goes on** (the owner asked): a day counts when its challenge was won on time before the levels
  were made anew, although the new level of that day has no result (`streak` in `state/daily.ts`, by the old id
  `hdaily-<date>`). The week's comb shows the new levels, so those days look unplayed there.

Not done: legacy daily challenges have no page of a day's results (the new level of that date has it), and a legacy
level won now earns no "on time".

To see Legacy on a server that was already running: restart it (the board and `/api/hive/legacy` come with the new
build). A database on which an earlier build of this branch had switched the old levels off gets them back in play
on the move.

### 2026-12-24: the help is hard to understand (players, passed on by the owner)

Asked for: all help so simple that anybody gets it, Hive's most of all. What was wrong: a clue's card was one paragraph of
40 to 70 words under a loop that played something else than the words said at that moment, and the first cards already
used the game's own terms. The techniques' cards, told in steps with arrows, read much better. So:

- Every clue's card and the basics are now told in steps like the techniques (`steps` in `game/tutorial-scenes.js`, played by
  `GuideScene`): one sentence or two, the clue rimmed, arrows to the caps it counts, then the caps open. Easier boards
  for the counts, honey counts, patches and octagons. The rest (a rule's fine print) stands small under the steps.
- A card shows a mistake being made (the red rim) and one shows the win.
- The controls' cards play slower, with a bigger hand and the words of what is pressed beside it.
- The techniques' words are rewritten too; their boards and order are as before. The lines of the in-game tips are
  untouched: they point, they do not explain.

Not judged by play yet: whether new players get it now.

## Decided

- The tiers stay as they are in kind; the campaign's start gets easier by its mix, not by softer Medium and Hard
  (proposed 2026-12-21 after round 1; the owner asked for the Easy to Hard changes on that basis).
- The honey left is Medium's, never Easy's (2026-12-21; on 2026-12-20 it had been kept from Medium too).
- No trials at all, on no tier and not in an Extreme mode either (the owner, 2026-12-22, after playing Expert; until
  then: only on Master, at most three steps).
- Three clues of three kinds, or with two line clues, are Master's; Expert's three-clue steps are numbers on cells,
  or two kinds with one line clue at most (2026-12-22; the owner's rule was "only 2 types ... max in expert").
- Harder steps are spaced out (2026-12-22).
- A tip is chosen by what follows it: a single clue first, else a harder step, never above the level's grade. A
  harder step that a single clue follows comes before an easy cell that only makes a harder step possible
  (2026-12-22).
- Cells that only together lead on are one tip, at most four of them (2026-12-22).
- A tip charges in two minutes at most (three until 2026-12-22; `TIP_WAIT_MAX`). Still 60 % of the par, 30 s at
  least, three held. The par's refit had moved the charge with it: sooner on Easy and Medium, at the cap on most
  levels from Hard on. Not shorter than two: a hard step should get a fair try first (the owner's three-clue steps
  took about 40 s), and three tips are held. To be looked at again with round 3's times.
- The honey left counted against three clues is Master's alone (the owner, 2026-12-22, after hexcells.net's checker
  was found to have no such step on its ladder).
- No more test rounds: the difficulty stands as it is (the owner, 2026-12-22, after round 3).
- Only the guide works a step out; a tip shows where to look and names the technique, the player carries the idea
  over (the owner, 2026-12-22: "learning works best by doing"). So a tip does not play its steps on the player's
  board, and its line does not spell the step out with the level's own numbers.
- Two lesson levels per technique in the campaign, before the tier that first asks for it (open decision 2).
- The help's layout: D, one viewer for all three games, the solving techniques as the second tab of Hive's help (the
  owner, 2026-12-22: "D looks good", "Yes, build it"). Built.
- The campaign's shape as proposed in open decision 1 (the owner, 2026-12-22: "yes, sounds good"). Built that day.
- The lessons on Hard's and Expert's techniques stay right before those difficulties, after the line that ends the
  introduction (the owner, 2026-12-22: "Keep them there").
- Hive was in Beta then: the campaign could be built anew with new ids. Since its release (the owner, 2026-12-25) it
  keeps its levels and ids; ask the owner before anything that resets results.
- The main part's order (2026-12-28). A player said the levels come again about every 30. None does (710 different
  boards), but the plan's turns met every 30 levels: 60 % had the difficulty, board size and tiling of the level 30
  before. The owner chose to reorder the levels there are. They change places within stretches of at most 12 (`mixed` in
  `core/campaign.js`): 2 % at a distance of 30 now, 17 % at the worst distance. Ids and results stay; a player in the
  middle of a stretch finds at most 11 levels to win before the last one won, and won levels stay open.

## The decisions (all made, 2026-12-22)

1. **The campaign's shape: decided and built** (2026-12-22, the finding "the campaign made anew"). As proposed: a teaching part (each clue with a few Easy, then a few Medium
   levels on small hexagon boards, no Hard; octagons and blocks each in a chapter of their own later, a tier lower),
   then a main part from Easy up again with everything mixed, Expert from about 40 % of the way, Master only in the
   last 15 % and about one level in eight there, a breather every fifth or sixth level. Rough mix: 15 % Easy, 35 %
   Medium, 30 % Hard, 15 % Expert, 5 % Master. Code: `core/campaign.js` (`CHAPTERS`, `STEPS`, `tailTier`, `TAIL`),
   built by `tools/hive/build-levels.mjs`.
2. **Lessons per technique: decided** (the owner, 2026-12-22: "Two levels for each technique as lessons is good
   before the difficulty is introduced that uses that technique"). Two levels per technique just before the tier that
   first asks for it (inside, honey left and counting before the first Medium; shared caps and one holds two before
   the first Hard; three clues before Expert; Master has no technique of its own now): a small hexagon board with
   counts where it is needed once at an obvious spot. Built with the campaign (2026-12-22): the build picks such a
   level from generated ones, the generator is as it was.
3. **Extreme: decided and built** (the owner, 2026-12-22: "Build it now", "No spacing"). A sixth difficulty in
   Endless's "Play custom": rated Master, no trials, its harder steps may follow each other directly. **Not as
   asked:** Master's cap was never what held a Master back (a Master has one or two of the hardest steps, far under
   it), so lifting it made nothing harder. What does: every kind of clue (always, for an Extreme), every clue
   thinned that can go, no cell opened afterwards, and the pick of many tries. The result has about one and a half
   times to twice a Master's harder steps, three of the hardest at least; more would need a generator that lays
   clues out for hard steps on purpose. `docs/hive-generator.md`, "Extreme", has the numbers. The owner has not
   played one.
4. **Par and points: decided** (the owner, 2026-12-22: "Keep both, refit later"). The par stays as fitted to round 2,
   the leaderboard's points as Crates'. Both are refitted from the times the server stores per win, once real
   players have played for some weeks (points are worked out on every request: no migration).
5. **Octagons and blocks: decided and built** (the owner, 2026-12-22). A press on an open clue lights the cells it counts, on
   every board, hexagons too: it shows neighbours, never an answer, costs nothing and is no tip. Octagon and block
   levels stay a difficulty lower in the campaign.
6. **Medium is minimal: decided, it stays** (the owner, 2026-12-22: "Keep it").
7. **The texts: decided, the lines built, the read-through open** (the owner, 2026-12-22). A tip's line is per variation (seventeen, as the guide has
   examples), still naming the technique and what to look for and leaving the working out to the player. Every text
   (guide, tips, tutorial cards, English and German) goes on one page for the owner to read; what they find unclear
   is fixed then. The page: `node --experimental-strip-types tools/hive/texts.mjs <out.html>` (184 texts, numbered
   like C12). The owner, the same day: "keep the texts as they are for now".
8. **A tip that leads nowhere: decided and built** (the owner, 2026-12-22: "Say so, and cost nothing"). Its note says that
   nothing follows from the cell directly, and the tip is not used up; the win still counts as helped.
9. **Merging and release: decided** (the owner, 2026-12-22: "You tell me when"). Everything is built on the branch;
   it goes to `main` by rebase (linear history) only on the owner's word. The release is theirs (the Release workflow).
   The word came the same day, after the owner had checked Legacy on the dev server: rebased and pushed to `main`.

Fixed after a review of the release (2026-12-22): "One inside another" decided only by a {n} or -n- got the line of a
plain count, which is wrong there; it is no variation now (`tipVariant` gives null, 42 tips on 710 campaign and 710
Legacy levels) and shows the technique's own line. A trial inside a trial (Legacy only) named no clue: it names all
the inner trials went by. The line of -n- said its honey never touches; the rule is that it leaves a gap.

Also decided that day: a lesson's tile keeps the violet corner ("The violet corner is good, so keep it"). And asked
for while Extreme was built: "Play custom" lets the player choose the comb's size (auto, small 10 × 7, medium
16 × 10, large 22 × 12, huge 33 × 17, as hexagon boards); built.

## Next steps

1. The ladder stands (round 3 played in part, all fitting; the owner tests no more). Not judged by play: the
   octagon and block Experts and Masters and most hexagon Masters. Tune only on what players say.
2. Every decision is made and built (2026-12-22, "The decisions" above).
3. The owner has not played the new campaign: its first hundred levels against the wishes, and the lessons (do they
   show their technique at an obvious spot?). Nor an Extreme.
4. The help's texts are rewritten (2026-12-24, "Findings"), the tips' lines are not. For a read-through, `tools/hive/texts.mjs`
   makes the page with every text.
5. The par and the points: refit from the times the server stores, once real players have played for some weeks.
6. Done 2026-12-22: rebased onto `main`, checked, pushed. Left: the release, which is the owner's. Before it, a
   try of the server's move to Legacy on a copy of the live database is worth it (it was tried on made-up old levels
   and on the dev server's).

## Checks after a change

```
pnpm exec vitest run web/src/hive
pnpm typecheck
node tools/hive/golden.mjs        # only when hexagon levels may change; then look at what changed
node tools/build-daily.mjs        # the server's bundle; pnpm test:daily checks it is current
pnpm test:go                      # the server keeps a level in daily_test.go
node tools/hive/tip-leads.mjs     # after changing how a tip picks its cell: both "missed" columns stay 0
pnpm test:release                 # changesets
```

A change players notice gets a changeset in the same commit (`AGENTS.md`).
