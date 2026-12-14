---
name: sokoban-level-design
description: Use when designing, generating or improving Sokoban levels for the game in web/src/sokoban (hand-built chapter levels in tools/levels/*.json, levels for a given difficulty or mechanic, or polishing generator output). Covers the lab.mjs workflow, design principles, per-mechanic idioms, difficulty tuning and a delivery checklist.
---

# Designing Sokoban levels

Read first, once: `tools/levels/DESIGN.md` (file format, rules, score table), the top comments of
`web/src/sokoban/core/engine.js` (characters) and `tools/lab.mjs` (commands). A good level is **one discoverable idea,
on a compact board, that the best solution really uses**. Everything below serves that.

## Format in one glance

A level file is a JSON array of `{ "idea": "...", "want": "Hard", "rows": ["#####", ...] }`.
`#` wall, space floor, `@` player, `+` player on target, `$` box, `.` target, `*` box on target,
`A B C` / `a b c` coloured boxes / targets, `~` ice, `^ v < >` arrows, `O` hole, `x y z` plates, `X Y Z` doors,
`1 2 3` teleporters (each exactly twice), `=` fence, `_` sticky target, `U D L R` laser emitters (a wall cell that
fires up/down/left/right; the player may not start in a beam), `I J K` inverted doors and `E F G` every-plate doors
(on plates `x y z`), `p q r` paint tiles (a box pushed onto one takes colour A / B / C), `k` keys and `H` locks, `%` exit (with one, every box home is not enough: the player must then stand on an exit), `n s w e` conveyor belts moving north / south / west / east, `/ \` deflectors, `4 5 6` box teleporters (pairs), `:` crumbling floor, `f g h` latching switches (plates `x y z` that stay held once the player or a box has stood on them), `m` magnets (each allows one pull). No character for a coloured box on its target. Fill outside the room with `#`.
Size limit 14 x 12; most levels fit 10 x 9. Labels: Easy < 14 <= Medium < 27 <= Hard < 42 <= Expert < 55 <= Master.

## The commands

Work in a scratch file (e.g. `tools/out/wip.json`), never straight in a chapter file until the level is done.

```
node tools/lab.mjs check FILE.json [--only 2,3] --show --solution   # verdict, score parts, mechanic use, solution
node tools/lab.mjs goals FILE.json --only N [--min 12] [--max 40] [--prefer tricky|plain] [--count 5]
node tools/lab.mjs starts FILE.json --only N [--tries 400] [--count 5]
node tools/lab.mjs gen --size small|medium|large|xlarge --tier Easy|Medium|Hard|Expert|Master \
    [--feats color,ice,arrow,fence,sticky,tele,hole,door,invdoor,alldoor,laser] [--count 3] [--seed 1]
```

After putting levels into `tools/levels/*.json` (see AGENTS.md):

```
node tools/test/solver.test.mjs
node tools/build-levels.mjs --master 32
node tools/verify.mjs
```

### Reading `check` output

```
Hard (score 38)   best possible 61 moves, 17 pushes, 7 box sessions, detour 8, greedy 79, traps .21, lost .36
score parts 0-1: length .50 (36%)  tricks .47 (30%)  search .20 (14%)  danger .26 (12%)  mechanics .00 (8%)
ice: matters (without it: 25 moves)
7x7, 3 boxes, mechanics used: []  =>  OK
solution: luuulldRDrddlluRRuluurDurrdLLDlUruLddddrUUUluRRdldddrruLdlUUU
```

- `=> OK` means valid, solvable, rated as `want`, and no decorative mechanic. `CHECK: ...` says what is wrong.
  `BROKEN: NOT SOLVABLE` can also mean too big to solve: shrink the level.
- Solution letters: lower case = walk, UPPER case = push. Long lower-case runs = walking. Long runs of the same
  upper-case letter = straight pushes (tedium). Look for the moment where the solution does the clever thing.
- `detour` drives `tricks`, `box sessions`/`pushes` drive `length`, `greedy` drives `search`, `traps`/`lost` drive `danger`.
- `X: NOT USED` = the tile type is on the map but the best solution ignores it. `X: DOES NOT MATTER` = with it
  stripped (colours recoloured to plain) the level needs the same pushes and at most more walking. Both fail the level.
- `X: matters` only proves the solution changes without it. It is necessary, not sufficient: a mechanic that just
  makes the walk longer also "matters". Read the solution to see that it is the point of the level.
- **Blind spot:** a box that waits on a plate, or that serves as a stopper on its own route, is not counted as a
  detour. Door and ice-stopper levels are rated lower than they play. Do not pad them with walking to hit the label;
  add a real extra decision (a second keeper, an order constraint) or accept a lower label if the spec allows.

## Which workflow to use

Default to **B (improve a generated level)**. In a blind test (6 constraints, Opus designer, Opus rater) B averaged
6.5/10 and A 5.8/10; B won 5 of 6 constraints, each by one point. B's levels were denser with a clearer idea, and B
needed fewer checks (about 25 against about 35). The sample is small, so treat it as a lean, not proof.

- **Use B first:** generate 2-4 seeds per constraint, pick by solution, then strip and tighten (below). Most of the
  generated level should survive: the gain comes from choosing the right candidate and cutting unused cells.
- **Use A when B finds nothing:** no candidate has a surprising moment, or the constraint combines mechanics the
  generator rarely interlocks, or you want a specific teaching level. A is also the way to get a level you could not
  get otherwise, but expect many unsolvable or too-easy drafts (levels with a shaft-and-lane idea needed about a
  dozen) and levels that land on the lower edge of their label.
- **Large boards are the weak spot for both:** the best large level scored 5-6. Keep them as small as the idea
  allows and check the solution for long straight runs.
- Either way, a separate review of the final levels pays off: neither approach reached 8/10 in the test.

## Workflow A: design from scratch around an idea

1. **Write the idea first**, as one sentence about what the player must work out ("the box at home must leave
   to act as a stopper"). Not "boxes must reach targets", not "colours must be sorted".
2. **Draw the smallest room that forces it.** Start with the key spot (the neck, the shaft, the ice lane, the
   door), put targets where the idea bites, then add only the walls and floor needed to reach it. 2-3 boxes are
   usually enough up to Hard; difficulty comes from order and parking, not box count.
3. Save to the scratch file and run `check --show --solution`.
4. **Read the solution.** Does it do the idea? If there is a boring shortcut, close it with a wall or move a box.
   If a mechanic is NOT USED / DOES NOT MATTER, either make the idea depend on it or remove it.
5. **Strip.** For every floor cell, tile and box ask "does the solution or a tempting wrong move need this?".
   Wall off empty corners and halls, replace unused holes/ice/arrows with walls or floor, re-check. A cut that
   leaves the solution identical proves the cell was decoration: keep the cut.
6. **Tune** the rating (see below), using `goals` / `starts` if you want proposals for target or start cells
   once the walls are right. Treat their proposals as candidates, then re-check that the idea still holds.
7. **Rewrite the idea** from the real solution, and run the checklist.

## Workflow B: improve a generated level

Generated levels are rated correctly but have no idea: loose rooms, random tile sprinkles, difficulty from
walking. Use them as a quarry, not as finished work.

1. Generate several candidates into a scratch file, ready for `check`:

   ```
   node tools/lab.mjs gen --size medium --tier Hard --feats door --count 5 --seed 7 | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const L=[...s.matchAll(/\"rows\": (\[.*\])/g)].map(m=>({idea:'TODO',want:'Hard',rows:JSON.parse(m[1])}));require('fs').writeFileSync(process.argv[1],JSON.stringify(L,null,1))})" tools/out/raw.json
   node tools/lab.mjs check tools/out/raw.json --show --solution
   ```

   (`gen` prints each level as a board plus a `"rows": [...]` line; any of those lines pasted into
   `{ "idea": "...", "want": "...", "rows": ... }` inside `[ ]` is a checkable file too. Try a few seeds;
   "nothing found" means try another seed or tier.)
2. **Pick by solution, not by score.** Choose the candidate whose solution contains a surprising moment: a box
   pushed away from its target, a box parked and fetched later, a keeper left on a plate, a stopper. Skip ones
   whose solution is mostly walking or straight runs.
3. **Name the idea** that moment suggests, in one sentence. If you cannot, take another candidate.
4. **Strip decoration:** every tile that the solution never touches and that tempts no wrong move becomes wall.
   Unused special tiles go. Duplicated plates/doors or teleporter pairs that only shorten walks go.
5. **Tighten the room** until the idea is the only way: close side routes that bypass it, remove alternative
   parking spots so the right one must be found, cut empty rows/columns. Re-check after each cut; a cut that makes
   it unsolvable shows a cell the idea needs.
6. **Move boxes/targets only lightly, and only after the cuts.** Moving them to sharpen an idea usually made the
   level unsolvable or changed its label in the test, so make one small move at a time and re-check. Good moves:
   put the target where the box cannot go straight, start the "obvious" box where pushing it first locks the level,
   put a keeper box near its plate. If a move breaks it, undo it and pick another candidate instead.
7. Re-check, tune to the wanted label, rewrite the idea from the final solution, run the checklist. The result
   should look designed: if someone could not tell why each wall is there, keep going.

### Strip scan (both workflows)

Wall off every floor cell one at a time, run `check`, and keep every cut that leaves the solution and the label
unchanged: those cells were decoration (the from-scratch agent found two decorative holes and a lot of floor this
way). A cut that makes the level unsolvable marks a cell the idea needs. A cut that changes the solution but keeps
a good idea is a design choice, not a free cut. Watch the label after cutting: removing slack raises the score, and
a level can be pushed from Hard to Expert, or just across a threshold by a cut.

## Design principles (from a scored comparison of 30 AI levels)

Best scored (7-8/10): tiny boards where every tile counts and the solution does exactly the stated idea.

```
opus-2, Hard, 8/10                      opus-1, Medium, 7/10
#######                                 #######
#. . .#   three targets above a          #..  ##   two boxes side by side under the
# $ $ #   two-wide neck: each box        #. $$##   ceiling can only be split from above
##$ ###   must be parked below and       ##  $ #
#   @ #   lined up under its own         ##  @ #
#     #   target before it goes up       #######
#######
```

Worst scored (2-3/10):

```
haiku-9, wanted Expert, 2/10           Why it failed: a lattice of one-wide corridors, long rather
#############                           than clever; colours DOES NOT MATTER (made by recolouring a
#    O a #a##                           plain layout at random); holes sprinkled, no plan.
# ## ## ## ##
#  $   A  O##                           haiku-6 (3/10): three teleporter pairs in a wall maze,
# # ### ## ##                           82 moves of travel, teleporting saves only 14 moves.
#  O A     ##                           haiku-10 (2/10): missed its label; doors and teleporters
# ## ## ### #                           scattered on a cluttered board.
# b B @    ##
#############
```

What separated them:

- **Compact.** No empty halls, no open floor beside the puzzle, no thick wall filler that makes a big board
  for a small idea. Sonnet's levels lost points almost every time for "the empty room on the left".
- **The idea is in the solution.** Ideas written as placeholders ("colours must be sorted") scored low; ideas
  written after reading the solution ("the A must go up the shared shaft before any B") scored high.
- **Hard because of thinking, not walking.** Expert by repeating one push pattern three times, by box count,
  or by a long corridor network is weak. Opus's large levels lost points for long straight pushes across the map:
  a good idea stretched into tedium. If the solution has runs like `RRRRRR` or `uuuuuuu`, shorten the board.
- **No search-scripted levels.** Scripting box/player positions in a drawn room until the label fits gives
  correctly rated, idea-less levels. Hand-designed levels beat them. Use `goals`/`starts` only after the idea
  and walls are fixed.
- **Every special tile earns its place.** One teleporter pair with a clear job beats three.
- **Same rooms, different job.** Levels in a chapter must look and play differently. Reusing a room with the boxes
  moved, or rotating or mirroring a level, gives a repeat players notice (`tools/similar.mjs` finds them).
- **Original:** no copies or variations of published Sokoban levels.
- **Not on the edge of the label.** A level rated 42 is Expert and one rated 41 is Hard; 28 is nearly Medium. Levels
  that only just make their label were rated lower in review. Aim for the middle of the band, and check the board
  still plays at that difficulty and is not only above a number.
- **Short can be a flaw.** A Hard level solved in 19 moves felt thin even though it was rated correctly.
- **Walking repeated.** A level where the player walks through the same teleporter or corridor twice scores lower:
  find a way to use the second pass for something else.

Before/after (Sonnet's level 1, Medium): the bottom-left floor is never used.

```
before                after (walls in the unused corner)
########              ########
#  .   #              #  .   #
#    # #              #    # #
#@ #.$ #              #@ #.$ #
#   $$.#              #   $$.#
#  ##  #              #####  #
########              ########
```

Same solution, same score: the cells were decoration, so cut them. Cutting the free left column as well
(7 wide) changes the solution and pushes the level from Medium 25 to Hard 29: removing slack raises difficulty.

## Mechanics: idioms that work, traps that make them decorative

**Colours** (`A B C` on `a b c`). Works: an order constraint (two colours share one shaft or lane, so one must go
first; a lane that takes b, a, b, a from the far end), a box one push from home that must leave first because it
blocks the way. Trap: colour that only adds distance; random recolouring of a plain layout -> DOES NOT MATTER.

**Ice** (`~`). Works: stoppers (park one box at the wall so the next one halts one cell short; a box already home
leaves to be a stopper and returns), the player sliding past where they want to stop, a lane that carries a box past
pockets so it must come back. Trap: sprinkled ice patches that the solution never slides on; an ice field much bigger
than the idea needs.

**Arrows** (`^ v < >`). Works: a one-way gate with no way back (finish this side first), a box that must go once
round a loop to reach a target next to it, an arrow as the only ramp onto ice. Trap: arrows that only lengthen the
walk round; arrows on cells the solution never crosses.

**Teleporters** (`1 2 3`). Works: the back door to get behind a box on the far side of a wall; a box parked on a
pad shuts it (plug it on purpose, or avoid plugging the one you still need); choosing which pad puts you behind the
right box. Trap: teleporters as shortcuts that only save walking (haiku-6); several pairs in a maze.

**Holes** (`O`). Works: choosing which box to sacrifice and into which hole (the tempting hole next to the target is
the wrong one), filling a hole to stand on it and push from there, the box already home must go in. Trap: holes with
an obvious spare box and no choice; holes off the route.

**Doors and plates** (`x y z` / `X Y Z`). Works: a keeper box held on a plate while another passes, then taken off
again; relays where each box takes over the plate for the next; a plate behind the door it opens; standing on a plate
yourself only helps for one step. Trap: duplicated plates and doors that add walking; a door that the solution passes
once with a box that has nothing better to do. Remember the blind spot: rated lower than it plays.

**Fences** (`=`). Works: a fence across the only gap lets the player through but keeps a box on its side, so the box
must take the long way round; a fence pen where the player parks safely. Trap: fences off the route; a fence that only
closes a gap no box would use anyway (check with the lab that the fence matters).

**Sticky targets** (`_`). Works: the target in the way must be filled last, because a box on it never moves again;
the obvious nearest box is the wrong one to glue. Trap: sticky targets that the natural order fills correctly anyway.

**Lasers** (`U D L R` in the outer wall). Works: a box parked in the beam as a shield so the player can cross, then
moved on, with the beam closing behind; a box that must stay in the beam until the last moment. Trap: beams that cut
off nothing; a player cell that the only shield box later lights up (refused pushes are easy to miss in drafts).
Beams cross open doors (a plate becomes a switch for a beam: holding it lets the beam through, or shuts it out with an
inverted door) and turn on deflectors (a box parked on the deflector cuts the whole bent beam).

**Inverted and every-plate doors** (`I J K`, `E F G`). Works: one plate that opens a plain door and shuts an
inverted one, so the order of crossing is the puzzle; a box that must leave the plate to let you back; two boxes (or a
box and you, next to the door) holding both plates of an every-plate door. Trap: an inverted door whose plate nothing
ever needs to hold (it is plain floor then); an every-plate door with spare boxes lying next to its plates.

**Paint** (`p q r`). Works: a splash in a bottleneck that every box through it has to cross, so one box must take
the long way to stay plain; a box that must be painted and then brought back past where it came from; a coloured box
repainted because there are more targets of a colour than boxes. Trap: a splash only the target's own colour ever
crosses (it is floor then); a splash right in front of its target with nothing else in the level.

**Keys and locks** (`k`, `H`). Works: a lock as the only way a box can take (the player must open it from the right
side first); a key lying where a box must go, so it is fetched early; one key for two locks, where only one is the
right choice; a lock as a shortcut for the player late in the level. Trap: a lock beside an open passage (it changes
a few moves, nothing more); keys and locks that the natural route collects anyway.

**Conveyor belts** (`n s w e`). Works: a belt that carries a box past the cell where it should stop, so it must be
pushed onto the belt from a different spot or the belt's end blocked first; a belt as a one-way delivery into a room the
player cannot reach; a turning belt that brings a box round a corner no push could. Trap: a belt beside the route that
only saves the player a step (`check` reports DOES NOT MATTER: a mechanic only matters when the level without it is
unsolvable, needs other pushes or is shorter). Belts keep running: a box waiting on a belt behind another box, a
closed door or the player moves on as soon as its way is free, so a parked box is a timed release (move the blocker
and it goes), and the player standing in front of one holds it. A player standing on a belt (blocked at its end)
cannot step back to where it comes from, only to the sides or forward: a belt that runs into a wall can be a one-way
trap for the player too.

**Deflectors** (`/ \`). Works: a deflector that turns a pushed box round a corner into a dead-end target no push
could reach; one at the end of an ice lane that sends boxes sideways, so the order of the slides matters; a deflector
the player bounces off, which makes a one-way route. Trap: a deflector beside the route that nothing ever enters.

**Box teleporters** (`4 5 6`). Works: the far pad in a dead end or corner no push could reach, so the target there is
only fillable by teleport; a box parked on the far pad that blocks the jump of the next box, so the order matters; a
pad in the only passage, which a box crossing it never gets past. Trap: a pair that only shortens a box's way.

**Crumbling floor** (`:`). Works: the only passage into a room made of crumbling floor, so you get in once and must
take everything you need with you, or bring a box to fill the hole behind you; crumbling cells around a target, so the
order in which you walk past them matters. Trap: crumbling floor off the route, which nothing ever crosses.

**Latching switches** (`f g h`). Works: a switch you can only reach by going through its door the long way, so pressing
it once frees a box for other work; a box parked on a switch for one push and then taken on, where a plain plate would
need it to stay; a switch that shuts an inverted door for good, so pressing it too early locks you out. Trap: a switch
that a box or the player stands on until the end anyway, where a plain plate would do (`check` swaps it for one).

**Magnets** (`m`). Works: a box that starts in a corner or against a wall where no push can move it, so the one pull
decides which box gets freed; a magnet behind the boxes, so you have to plan the walk to it; two boxes that each need
the only pull, where the right choice is not the obvious one. Trap: a pull that only saves walking round a box (the
generator throws those away), or a magnet so close that the pull is the first move anyway.

**Exit** (`%`). Works: the last box goes onto a target in the only passage to the exit, so it must be pushed there from
the exit side (push it past and back, or take the long way round); an exit in a room the obvious finishing order walls
off. Trap: an exit the player can walk to after the plain solution (`check` replays the best solution without the exit
and reports DOES NOT MATTER when an exit is still in reach).

Two-mechanic levels (finale): the mechanics must interlock (the box on plate y is also the stopper on the ice; the
arrow is the only way in, the teleporter the only way back). Two separate mini-puzzles side by side is weak.

First levels of a chapter teach the tile in a few moves: one rule at a time, no accidental way to get stuck.

## Reaching a target difficulty

| Ingredient (weight) | Raise it | Lower it |
|---|---|---|
| length (36) | more box sessions: make boxes be revisited (park and fetch), targets that need several approaches | fewer boxes, boxes start nearer home, one session per box |
| tricks (30) | detours: a box must leave its target, be parked aside, go the long way round; involve 3+ boxes | open the direct route, give parking space for free |
| search (14) | the greedy "push towards target" order fails: block the obvious first box, put the near box in the way | make the natural order correct |
| danger (12) | non-obvious dead pushes: a tempting hole, a corner that seals a lane, a box that plugs a pad | wider rooms, no corner traps |
| mechanics (8) | the solution uses more tile types | fewer tile types |

- Search and danger count less in short levels. Length alone is a poor lever: raise tricks first.
- Tightening a room usually raises the score (fewer free routes). Adding a box raises length, but adding walking
  or a longer corridor makes it worse to play without much score: avoid.
- Too high: give one box a free parking spot, move a target one cell closer, remove a box.
- Master (>= 55) needs everything at once: several interlocking decisions, 3-4 boxes, two mechanics, real danger.
  It is hard to reach without padding; Haiku could not. Build the idea first, then add a second layer that the
  first depends on (a keeper that is also needed elsewhere, a pad that must stay free), not more distance.

## Checklist before delivering

- [ ] `check` prints `=> OK`: valid, solvable, rated exactly as `want`.
- [ ] No `NOT USED` or `DOES NOT MATTER`; every required mechanic is used and is the point, not a detour.
- [ ] Within the size limit (14 x 12, or the spec's limit; 10 x 9 is typical). Outside the room is `#`.
- [ ] No empty areas: every floor cell is on the solution or holds a tempting wrong move. No unused tiles or boxes.
- [ ] No long walking stretches or long straight push runs in the solution, and no walk repeated twice.
- [ ] The rating is not on the very edge of its label (e.g. 42 for Expert, 27 for Hard).
- [ ] Strip scan done: no cut leaves the solution unchanged.
- [ ] The `idea` was written after reading the real `--solution` and describes what the solution actually does.
- [ ] Differs from the other levels in its chapter; not a copy of a published level.
- [ ] `node tools/similar.mjs FILE.json` passes: no campaign level is the same (rotated, mirrored, colours swapped)
      or 80% similar or more. Below that, look at the pairs it lists from `--min 0.65`: the same room with the boxes
      moved is a repeat for the player even when the number is lower.
- [ ] For chapter files: right count and `want` order per DESIGN.md, then the three AGENTS.md commands pass.
