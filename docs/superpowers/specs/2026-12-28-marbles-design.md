# Marbles: design

A sorting puzzle: open boxes of marbles in the right order, so the belt under them never runs over. Inspired by Marble Sort;
rules and extras were taken from watching it played (levels 1 to 60 and every twelfth or so up to 624). The owner asked for the whole game
in one go (2026-12-28), on the branch `feat/marbles`, and for the game only: **no lives, power-ups, coins, or anything else
that is sold there.** No level is copied: all are made by our own generator. It follows `docs/game-frame.md` in everything not said here.

## Rules

- **Boxes** stand on a board, nine marbles of one colour in each. A box can be opened when it is **free**: it stands in the
  bottom row, or beside an empty cell from which empty cells lead down to the bottom row. Its marbles run through the funnel onto the **belt**.
- Below the belt, **trays** wait in lanes. The front tray of each lane takes three marbles of its colour from the belt, goes, and the next one moves up.
- When everything has come to rest and more marbles are left than the belt has room for, the level is lost (undo helps). It is won when all boxes are open.
- **Nothing depends on speed.** A tap is worked out at once and to its end (`core/play.js`); the marbles only show it. Where two front trays
  want the same three marbles, the lane further left gets them, as the belt passes it first. Fast tapping is safe.
- **The result is how full the belt ever was** (marbles left on it after a tap, the most of the whole game): every level takes the same
  number of taps, so taps say nothing. Par is the lowest the solver knows. Stars and badges are Crates' by that number: three
  stars within 20 % of par, two within 60 %; Flawless for three stars without undo, Optimal for par without undo or a tip. A lower number is better, so the server treats it as Crates' moves.
- Undo is free and unlimited.

| Extra | id | Rule |
|---|---|---|
| Mystery box | `hidden` | Its colour shows once it is free |
| Dispenser | `feeder` | Pushes its next box onto the cell in front whenever that is empty. The next colour is seen in its mouth |
| Mystery tray | `veiled` | Its colour shows once it is at the front |
| Tied boxes | `tied` | Two boxes that open together; one of them free is enough |
| Arrow | `arrow` | The box is only free when the cell its arrow points at is |
| Plate (n) | `plate` | Covers boxes until n trays have been filled |
| Doubler | `tube` | A pipe two cells wide. A box right above it pours through it, and twice as many marbles come out |
| Chain and key | `chain` | A chained row opens with the box that has the key of its colour |
| Coupled trays | `coupled` | Two trays in neighbouring lanes take marbles only once both are at the front |
| Chest (n) | `chest` | Once it is free and there is room, it throws n boxes onto the nearest empty cells |
| Crate (n) | `crate` | Covers four cells; loses a board with every box opened beside it |
| Locked tray | `lock` | Takes nothing until a silver key was found in a box. A key fits any lock |
| Bolt | `bolt` | Covers cells in a line; slides out once the cell its ring points at is empty |
| Double floor | `stack` | Once all its cells are empty, the next boxes come up |
| Turntable (n) | `gear` | A dispenser that fills every empty cell beside it |
| Glass | `glass` | A box behind glass: two boxes beside it have to be opened first |
| Geode | `geode` | Bursts by itself as soon as it is free: nine more marbles, asked for or not |

Left out: crossed bolts (two bolts say the same), plain power-ups, boxes whose colour is only seen after opening them (guessing, unfair where the belt counts for the stars).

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

`web/src/marbles/` like `web/src/escape/`, `tools/marbles/`, the server's `daily/marbles.go`, `community/marbles.go`. Campaign of 710 levels: a chapter
per extra (three lessons, nine levels), then waves. The Workshop's editor draws the board; the trays are dealt by the app. Beta at first.

## Format

`{ rows, parts, covers, lanes, room }`, in the header of `core/board.js`.
