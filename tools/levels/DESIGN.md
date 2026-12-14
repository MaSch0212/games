# Hand-built campaign levels

The first 325 campaign levels are designed by hand, one JSON file per chapter in this folder. `tools/build-levels.mjs`
puts them into `server/internal/catalog/data/levels.json` in file order, followed by generated levels. `extra.json`
(levels of the former AI lab, sorted by difficulty, same format plus a `name`) is mixed into the finale: both keep
their order and are spread evenly over it, so the AI lab levels with the older tiles come between the finale levels
with the newer ones. New extra levels go at the end of that file.

## Files

| File | Levels | Wanted difficulty, in order | Mechanics allowed |
|------|--------|-----------------------------|-------------------|
| `01-basics.json` | 14 | 4 Easy, 4 Medium, 4 Hard, 2 Expert | none (plain boxes and targets) |
| `02-colours.json` | 10 | 2 Easy, 2 Medium, 2 Hard, 4 Expert | colours |
| `03-ice.json` | 12 | 4 Easy, 3 Medium, 5 Hard | ice (+ colours) |
| `04-arrows.json` | 12 | 3 Easy, 4 Medium, 4 Hard, 1 Expert | arrows (+ colours, ice) |
| `05-teleporters.json` | 12 | 3 Easy, 4 Medium, 4 Hard, 1 Expert | teleporters (+ earlier ones) |
| `06-holes.json` | 12 | 4 Easy, 5 Medium, 3 Hard | holes (+ earlier ones) |
| `07-doors.json` | 12 | 3 Easy, 4 Medium, 4 Hard, 1 Expert | doors (+ earlier ones) |
| `08-fences.json` | 12 | 3 Easy, 4 Medium, 4 Hard, 1 Expert | fences (+ earlier ones) |
| `09-sticky.json` | 12 | 3 Easy, 4 Medium, 4 Hard, 1 Expert | sticky targets (+ earlier ones) |
| `10-lasers.json` | 12 | 3 Easy, 4 Medium, 4 Hard, 1 Expert | lasers (+ earlier ones) |
| `11-door-tricks.json` | 13 | 3 Easy, 4 Medium, 5 Hard, 1 Expert | inverted and every-plate doors (+ earlier ones) |
| `12-paint.json` | 12 | 3 Easy, 4 Medium, 4 Hard, 1 Expert | paint (+ colours) |
| `13-keys.json` | 12 | 3 Easy, 4 Medium, 4 Hard, 1 Expert | keys and locks (+ earlier ones) |
| `14-exits.json` | 12 | 3 Easy, 4 Medium, 4 Hard, 1 Expert | exit (+ earlier ones) |
| `15-conveyors.json` | 12 | 3 Easy, 4 Medium, 3 Hard, 2 Expert | conveyor belts (+ earlier ones) |
| `16-deflectors.json` | 13 | 3 Easy, 4 Medium, 5 Hard, 1 Expert | deflectors (+ earlier ones) |
| `17-box-teleporters.json` | 12 | 3 Easy, 4 Medium, 4 Hard, 1 Expert | box teleporters (+ earlier ones) |
| `18-crumbling.json` | 12 | 3 Easy, 4 Medium, 4 Hard, 1 Expert | crumbling floor |
| `19-latching.json` | 12 | 3 Easy, 4 Medium, 4 Hard, 1 Expert | latching switches (+ doors) |
| `20-magnets.json` | 12 | 3 Easy, 4 Medium, 4 Hard, 1 Expert | magnets |
| `21-finale-a.json` | 43 | 1 Medium, 28 Hard, 14 Expert | everything, at least two mechanics per level |
| `22-finale-b.json` | 40 | 16 Expert, 24 Master | everything, at least two mechanics per level |

The finale mixes levels with the tiles up to doors and levels that pair a fence, sticky target, laser, inverted or every-plate door, paint, keys, an exit, conveyor belts, deflectors, box teleporters, crumbling floor, latching switches or magnets with another tile.

## File format

A JSON array. One entry per level, in play order:

```json
{ "idea": "Park the first box in the alcove so the second one can pass.", "want": "Hard", "rows": ["#######", "#  .  #", "..."] }
```

- `rows`: the level text, format and rules at the top of `web/src/sokoban/core/engine.js`. Fill everything outside the room with `#`.
- `want`: the difficulty the level must be rated at (`Easy`, `Medium`, `Hard`, `Expert`, `Master`).
- `idea`: one sentence on what the player has to work out. Not shown in the game; it keeps the design honest.

## Rules of the format worth knowing

- A box of colour `A` only counts on target `a` (same for `B`/`b`, `C`/`c`); plain `$` goes on plain `.`.
  There is no character for a coloured box standing on a target, or for the player standing on a coloured target.
- Ice `~`: the player and a pushed box keep sliding while they stand on ice and stop in front of an obstacle. A sliding
  player does not push.
- Arrows `^ v < >` (one-way gates in the game): a tile that can only be entered moving in the arrow's direction and only be
  left in that direction (player and boxes, pulled boxes too).
- Teleporters `1 2 3` (each digit exactly twice): the player ending a move on one appears on its twin, unless a box
  stands on the twin. Boxes are never teleported, but a box may stand on a teleporter and block it.
- Holes `O`: the player cannot cross an open hole. A box pushed in fills it for good (the box is gone), so a level with
  holes needs spare boxes.
- Plates `x y z` and doors `X Y Z`: a door is open while a box or the player stands on a plate of the same letter.
  This is decided before each move, so the player can step from a plate into the door next to it.
- Fences `=`: the player walks over them like floor, a box can never enter one. A fence always counts as used; `check`
  reports it as decorative when the level without it (fences turned into floor) has the same solution length.
- Sticky targets `_`: plain targets; a box that ends a push on one can never be pushed again (a coloured box glued there
  loses the level). There is no character for a box that starts on one. They matter when the best solution without
  them pushes a box over a target or parks it on one, so most sticky levels are about the order of filling.
- Lasers `U D L R`: an emitter is a wall that fires a beam up, down, left or right. The beam runs until a wall, a shut
  door or a box; it crosses open doors and turns on deflectors. Doors count as the plates are held at that moment, the
  plate under the player included (stepping onto a plate can open a door that lets a beam onto that very plate). The player can never stand in a beam: not by walking or sliding into it, not after a push (a box pushed
  sideways out of the beam you stand behind is a push you cannot make), not by teleporting onto a lit pad. Boxes may
  stand in beams. A level where the player starts in a beam is invalid. In `check` the level without lasers has walls
  in place of the emitters.
- Inverted doors `I J K` (plates `x y z`): open exactly when a plain door of that letter would be shut, that is while
  nothing stands on any plate of the letter (the player on a plate counts too). Every-plate doors `E F G`: open only
  while every plate of the letter is held. All kinds of door share the plates of their letter, stop laser beams while shut and
  count as used whenever they are on the map; `check` turns inverted doors into floor and every-plate doors into plain
  doors to see whether they matter. There is no character for a box or the player starting on a plate. A door that
  shuts while a box or the player stands in it lifts them: the player can step down off it, a lifted box cannot be
  pushed or pulled until the door opens again.
- Paint `p q r`: a box whose push ends on the tile takes colour 1 / 2 / 3 (the colours of `A B C`) and keeps it until
  it is painted again; the player, and a box sliding over it on ice, do nothing to it (a box only slides over ice, so
  it always stops on a paint tile). With paint on the map only the totals have to fit: at least as many boxes as
  targets. There is no character for a box or a target on a paint tile. `check` turns paint into floor; the level
  without it is often invalid (a target colour no box has), which counts as mattering.
- Keys `k` and locks `H`: the player picks up a key by ending a move on it; a closed lock can only be entered by the
  player carrying a key, which opens it for good and uses the key up (any key fits any lock). Boxes cannot enter a key
  that is still lying there or a closed lock. Laser beams pass both. Keys count as used when the solution picks one up
  or opens a lock; `check` turns all keys and locks into floor to see whether they matter.
- Exit `%`: a floor tile. With at least one exit on the map the level is only solved when every box is home and the
  player stands on an exit; boxes may cross it. An exit always counts as used; `check` reports it as decorative when
  the best solution of the level without it ends where the player can still walk to an exit.
- Conveyor belts `n s w e` (moving north, south, west, east): a player or box that ends a move on a belt is carried on,
  one cell at a time, while it stands on a belt (each belt sets the direction) or on ice (which keeps it), and stops in
  front of whatever it could not enter (a box also in front of the player), like sliding on ice. Belts keep running:
  whatever waits on a belt is carried on at the end of the move that frees its way (a box pushed away, the player
  stepping aside, a door opening), and a move after which the belts would carry a shield out of a beam the player
  stands in is not possible. A belt can be entered from any side; the player may stand on one when the way on is
  blocked, and from there step off to any side or push forward, but not step back to where the belt comes from (against
  a straight belt, back round a curve). A box cannot be pushed onto a belt against the way it runs there. Belts that
  could carry something round in a loop are an error.
  `check` turns belts into floor to see whether they matter. For every tile type, mattering means the level without it
  is unsolvable, needs other pushes or is solved in fewer moves; one that only saves walking does not matter.
- Deflectors `/` and `\`: a player or box that enters one is turned 90° (`/`: right <-> up, left <-> down; `\`: right
  <-> down, left <-> up) and moves on in the new direction, like on ice, through further deflectors, belts and ice. It
  stops on the deflector only when the way on is blocked; from there it can step or be pushed in any direction. Laser
  beams turn on deflectors the same way (a box on the deflector stops the beam).
  Deflectors, belts and ice that could carry something round in a loop are an error. `check` turns deflectors into
  floor to see whether they matter.
- Box teleporters `4 5 6` (each digit exactly twice): a box that ends a push on a pad, after any sliding, jumps to the
  other pad of the pair, unless a box stands there (or the player steps onto it with this very push); then it stays on
  the pad. The player walks over pads like floor and is never moved by them; a box standing on a pad only jumps when a
  push brings it there. `check` turns them into floor to see whether they matter.
- Crumbling floor `:`: floor for the player and boxes until the player walks off it (any move or push that starts on
  it); from then on it is a hole, already for the rest of that move, and a box pushed into it fills it like any hole.
  A box standing on whole crumbling floor does not break it. `check` turns it into floor to see whether it matters.
- Latching switches `f g h` (for plates `x y z`): once the player ends a move on one or a box ends a push on one
  (sliding over it does nothing), it latches and stays held for good. Doors of its letter count it like a held plate
  (an every-plate door needs every plate and switch of its letter), so a latched switch shuts an inverted door for
  good. `check` turns it into an ordinary plate to see whether the latching matters.
- Magnets `m`: the player ending a move on one picks it up (boxes cannot enter a magnet still lying there). Each magnet
  carried allows one pull: stepping away from a box right behind the player drags it one cell, onto the cell the player
  left. The box moves only that cell (no sliding, riding or jumping), but falls into a hole, takes paint and latches a
  switch there. A box on a sticky target or lifted by a shut door cannot be pulled. In a solution a pull is the direction index + 4. `check`
  removes the magnets to see whether they matter.

## Checking

```powershell
node tools/lab.mjs check tools/levels/03-ice.json --show --solution
```

It reports for every level whether it is solvable, the best possible number of moves, the difficulty with its
ingredients, and for every special tile type on the map whether the best solution uses it and whether it matters.
`node tools/lab.mjs goals` and `starts` propose target or start positions for a room you drew (see the top of
`tools/lab.mjs`).

How the difficulty is made up (`web/src/sokoban/core/classify.js`):

| Ingredient | Weight | Rises with |
|------------|--------|-----------|
| length | 36 | box sessions (runs of pushes on the same box) and pushes. Sessions count at most once per two pushes |
| tricks | 30 | detour pushes: pushes beyond what the distances from boxes to targets and to the holes that get filled suggest. Parking a box, moving one out of the way, taking a box the long way round. Counts less when only one or two boxes are involved |
| search | 14 | positions a greedy "push every box towards its target" player tries before it finds a solution |
| danger | 12 | pushes that lose the level without it being obvious |
| mechanics | 8 | special tile types the solution uses |

Search and danger count less in short levels, where the dead ends are in plain sight.

Score below 14 is Easy, below 27 Medium, below 42 Hard, below 55 Expert, from 55 Master.

Known blind spot: a box that waits on a plate or as a stopper on its own route is no detour for the classifier, so
levels built on that are rated lower than they play.

## What a good level looks like

- It is built around one idea that the player can discover, and the best solution actually uses that idea
  (read the printed solution; if there is a boring shortcut, close it).
- Compact and deliberate: no empty halls, no walls, boxes or tiles without a purpose. Small rooms are fine;
  most levels fit in 10 x 9, none is larger than 14 x 12.
- Hard because of thinking (order, parking, getting behind a box), not because of walking distance or box count.
- The first levels of a chapter teach the new tile in a few moves: one rule at a time, no way to get stuck by accident.
- Every level in a chapter looks and plays differently from the others.
- Original work: not a copy or variation of a published Sokoban level.

- Not a repeat: no level may be the same as another one, rotated, mirrored or with the colours swapped, or differ
  from it in only a few cells (the same room with the boxes moved a little). `node tools/similar.mjs FILE.json` checks
  new levels against the whole campaign and fails from 80% similar on; `node tools/similar.mjs` lists the campaign's
  own close pairs, and `verify.mjs` fails on them.

Every level carries a permanent `id` (a UUID), added by `node tools/assign-ids.mjs`. Keep it when you edit a level;
ratings and saved progress are stored under it.
