# Marbles: design

A sorting puzzle: open boxes of marbles in the right order, so the belt under them never runs over. Inspired by Marble Sort;
rules and extras were taken from watching it played (pictures of the videos of levels 1 to 60 and about a hundred of those up to 624). The owner asked for the whole game
in one go (2026-12-28), on the branch `feat/marbles`, and for the game only: **no lives, power-ups, coins, or anything else
that is sold there.** No level is copied: all are made by our own generator. It follows `docs/game-frame.md` in everything not said here.

## Rules

- **Boxes** stand on a board, nine marbles of one colour in each. A box can be opened when it is **free**: it stands in the
  bottom row, or beside an empty cell from which empty cells lead down to the bottom row. Its marbles run through the funnel onto the **belt**.
- Below the belt, **trays** wait in lanes. The front tray of each lane takes three marbles of its colour from the belt, goes, and the next one moves up.
- When everything has come to rest and more marbles are left than the belt has room for, the level is lost (undo helps). It is won when all boxes are open.
- **Nothing depends on speed.** A tap is worked out at once and to its end (`core/play.js`); the marbles only show it. Where two front trays
  want the same three marbles, the lane further left gets them, as the belt passes it first. Fast tapping is safe.
  So the solver opens one box at a time, each to its end, and never counts on marbles of several boxes mixing in the funnel: tapping fast can neither help nor hurt.
- **The belt's pace** (`PACE` and `hurry` in `game/run.ts`) is the original's, measured in its videos frame by frame: 7.5 places a second, 10 at most with
  several boxes at once, some four seconds a round. Beyond that ours hurries only for a heap of four boxes or more and after five seconds, so nobody waits for it: a tap rests after 4 s (half of them), 7 s (nine of ten).
- **The result is how full the belt ever was** (marbles left on it after a tap, the most of the whole game): every level takes the same
  number of taps, so taps say nothing. Par is the lowest the solver knows. Three stars reach
  two thirds of the way from par to a full belt, two stars mean the belt was never full; a step is three marbles at least, as they lie on the belt in threes
  (`core/stars.js`). Flawless is three stars without undo or a tip, Optimal par itself without them. At first three stars reached three marbles above par, but
  the solver knows every tray and a player does not: on level 9 nobody simulated got them (2026-12-28). So the limits are wider, stand on the belt: a bar
  that starts full and gets shorter the fuller the belt was, and a win has the stars it still reaches (as in Bubbles and Jewels a covered star is one you have; a bar that filled up and put stars out confused the owner), and a tap on the lanes shows every tray to come, a mystery tray still as a `?`.
  For a while Swift (Flawless within a target time) stood in its place, but it asked for haste where the stars ask for care, so the
  owner dropped the clock (2026-12-28). A lower number is better, so the server treats it as Crates' moves.
- Undo is free and unlimited.

| Extra | id | Rule |
|---|---|---|
| Mystery box | `hidden` | Its colour shows once it is free |
| Dispenser | `feeder` | Pushes its next box onto the cell in front whenever that is empty. The next colour is seen in its mouth |
| Mystery tray | `veiled` | Its colour shows once it is at the front |
| Tied boxes | `tied` | Two boxes that open together; one of them free is enough |
| Arrow | `arrow` | The box is only free when the cell its arrow points at is |
| Plate (n) | `plate` | Covers boxes until n trays have been filled |
| Doubler | `tube` | A pipe, one cell wide or more (the generator: one to four). Every box above it in its columns, however high, pours straight down through it, past walls and boxes, and twice as many marbles come out; it is no way out, though: a box above it is free only by a way beside it, as in the games of this kind (a way out through it would let boxes beside its columns out undoubled). No big box above it. (Until 2026-12-29 only the box right above it counted twice, and that one could go out through it; levels whose trays fit only that rule are still played by it, `legacy` in `core/board.js`) |
| Chain and key | `chain` | A chained row opens with the box that has the key of its colour |
| Coupled trays | `coupled` | Two trays in neighbouring lanes take marbles only once both are at the front |
| Chest (n) | `chest` | Once it is free and there is room, it throws n boxes onto the nearest empty cells |
| Crate (n) | `crate` | Covers four cells; loses a board with every box opened beside it |
| Locked tray | `lock` | Takes nothing until a silver key was found in a box. A key fits any lock |
| Bolt | `bolt` | Covers cells in a line; slides out once the cell its ring points at is empty |
| Double floor | `stack` | Its places have one frame. Once all of them are empty, the next boxes come up together; until then a place that is empty shows the box waiting below, which cannot be opened yet |
| Turntable (n) | `gear` | A dispenser that fills every empty cell beside it |
| Glass | `glass` | A box behind glass: two boxes beside it have to be opened first |
| Geode | `geode` | Bursts by itself as soon as it is free: nine more marbles, asked for or not |
| Gate | `gate` | Bars over cells, down or up at the start, that turn with every box opened. When nothing at all can be opened, the shut ones open by themselves, so nobody is stuck behind one |
| Chameleons | `chameleon` | Two boxes or more; after every box opened, each that still stands gets the colour of the one before it (the first that of the last). A marble in the corner shows the next colour. None anywhere above a doubler: the trays needed would depend on the order |
| Big box | `big` | Two cells, eighteen marbles in one tap; free when one of its halves is |
| Parcel (n) | `parcel` | Covers cells until n boxes of its colour were opened, wherever they stand |
| Mixed box | `mixed` | Three marbles each of three colours |
| Moons | `moon` | Two boxes or more with six marbles of their colour and three moons. No tray takes a moon: they lie on the belt until all of the level are there, then all go at once, into the moon drain left of the funnel (where a holiday's ornament stands on other levels): it has a light for each, lit when it is on the belt, and its lid opens for all of them |
| Roller | `roller` | A cloth along a line; wound up by one cell from its far end with every box opened beside what is left of it |
| Wool | `wool` | Lies over trays, which take nothing until the box with its ball was opened. Three wools at most |
| Frozen tray | `icy` | Thaws once two trays were filled in the lanes beside it while it is at the front; by itself when nothing is left there, or every box is open |
| Two-colour tray | `duo` | Takes three marbles each of two colours, in any order, and goes when both halves are full. Counts as one tray filled |
| Cat | `cat` | Sleeps on a box, which cannot be opened, and goes one step of its trail of paw prints with every tap, there and back. An empty cell is as good to it, and marbles roll past it. When nothing but the box under it could be opened, it goes on by itself, so nobody is stuck. One a level; big and tied boxes and other covers are not on its trail. A cat, as Pim is at the crank already. Tapped it hisses; stroked (drawn over with a finger or the mouse button held) it purrs and hearts rise: no move, only a hidden achievement |

The last eleven came after the first campaign. It was made anew with all 28 (2026-12-28), once the owner said the list is final.

Left out: crossed bolts (two bolts say the same), plain power-ups, boxes whose colour is only seen after opening them (guessing, unfair where the belt counts for the stars).

### In the original, not here

Its later versions (store notes and two fan sites, read on 2026-12-28) have more than the videos show. Nothing here is decided; how some of them work is only known from one line.

- **New decisions**: a tap that uncovers a whole area (zip).
- **More of what is here**: covers that go with boxes opened beside them (ice, candy, bush, rock, fridge, pillar: as Crate and Glass); trays that open with their neighbours (chocolate, ice, rock, ropes: near Frozen, Locked and Coupled trays); a picture whose pieces lie in boxes; a box that comes back until its counter is at zero (toaster: near Dispenser).
- **Not for this game**: a fan and bomb marbles act on how marbles roll, which decides nothing here.

### Seen in its videos of levels 567 to 599

Worked out from stills in motion (2026-12-28). Mixed boxes, moons (cream marbles there), rollers, wool and frozen trays are built; two-colour trays and the cat are our own ideas.

- **The same as ours**: a shutter on a box that turns with every tap (Gate, on one box); a dial that counts filled trays (Plate); ice (Glass).
- **Nothing new after them** (checked 2026-12-28): the videos up to level 634, and a second still from the middle of each of the 483 last downloaded.
- **Not wanted**: a sack that shows its colour only once it is opened (guessing, see above).

## Approaches

- **Real physics decides** (as in the original): lively, but a level could not be solved, rated or undone reliably, and speed would matter. Out.
- **Rules worked out in turns, the marbles a show on top** (picked): solver, tips, par, undo, server levels as in every other game here; the
  renderer lets the marbles roll and only has to end where the rules are.
- **Levels**: a board first, then a random way to open it, and the trays in the order that way needs them, shuffled more or less (picked: always solvable
  or nearly). Drawing trays at random gives boards that are lost from the start.
- **Difficulty**: from simulated players who take the box that leaves the belt emptiest, now and then overlooking it. How often they win with the belt's
  room is the difficulty, and the room (18 to 42 marbles) is chosen to make it so.

## Look

Portrait machine: the board of boxes in Crates' stone frame, the funnel, the belt, the lanes of trays. 2.5D: everything has a lit top and a front
side, stands on a shadow; marbles are glossy balls. A closed box has a lid, a free one shows its nine marbles. Colours have signs (settings: Shapes on colours).
**Pim turns the belt's crank** beside the funnel: he cranks while marbles run, watches the belt when it gets full, is startled when it runs over, points at a tip's
box, cheers at a win.

## Parts

`web/src/marbles/` like `web/src/escape/`, `tools/marbles/`, the server's `daily/marbles.go`, `community/marbles.go`. Campaign of 710 levels, built like Hive's:
an introduction of 150 levels that is never Hard (ten plain levels, then a chapter per extra: three lessons, two levels that get a little harder from chapter to chapter),
then 28 waves of 20 levels that mix them all and start from Easy again: Hard from level 209, Expert from 310, Master from 589. Before, every chapter went up to Hard,
the first at level 9, which was too much too soon (the owner, 2026-12-28); a simulated player won 79 % of the first 30 levels then, 98 % now. Every extra is in about 40 levels (`core/campaign.js` draws those
used least so far first), so none is seen more than the rest. The Workshop's editor draws the board; the app deals the trays, and the player can drag them and choose their kind. Beta at first.

## Format

`{ rows, parts, covers, lanes, room }`, in the header of `core/board.js`.
