# Sokoban: ideas for new features

**Sound:** every new tile or mechanic needs its sound (docs/audio.md, "Every feature is heard").

Collected on 2026-12-06. A list to pick from.

**Implemented (2026-12-10):** fences, sticky targets (plain targets only) and laser beams, each with a campaign chapter
after Doors. They are marked below. Why the others waited: paint tiles change box colours, which the search core
groups its box slots by; crumbling floor, latching switches, keys and limited pulls add state that depends on where
the player has been, which breaks merging positions by the player's area; the exit tile changes the win check and with
it the move-optimal search and the solution rebuild; conveyors and deflectors are new kinds of sliding with loops to
rule out. Inverted doors, AND doors and box teleporters are cheap and the natural next candidates.

**Implemented (2026-12-11):** inverted doors and AND doors (every-plate doors), with the chapter Door tricks. Box
teleporters are the next cheap candidate; the search core's dead-box rules and push distances would have to learn
that a box can jump.

**Implemented (2026-12-11):** paint tiles, with the chapter Paint. With paint on the map the search core keeps all
boxes in one group and stores their colours in the position record.

**Implemented (2026-12-11):** keys and locks, with the chapter Keys and locks. Picking up a key or opening a lock is an
edge of its own in the search core (no push); positions with keys are not merged by the player's area.

**Implemented (2026-12-11):** the exit tile, with the chapter Exits. In the search core a position with every box home
is expanded like any other, and its walk to the nearest exit is a goal entry of its own; the generator puts the exit
where the best solution without it shuts the player away.

**Implemented (2026-12-11):** conveyor belts, with the chapter Conveyor belts. In the search core a belt works like ice
that sets its own direction; a level whose belts could loop is rejected, so a carry always ends. Since 2026-12-14 belts
keep running: what waits on a belt moves on once its way is free (engine `settle()`; in the search core a walking step
that frees one is an edge of its own, like a key).

**Implemented (2026-12-11):** deflectors, with the chapter Deflectors. In the search core a deflector works like ice
that turns the direction; loops through deflectors, belts and ice are rejected like belt loops.

**Implemented (2026-12-11):** box teleporters, with the chapter Box teleporters. In the search core a push that ends on
a pad moves the box on to the twin; the push graph behind the distance bounds gets an extra edge to the twin, so the
dead-box rules stay sound.

**Implemented (2026-12-11):** crumbling floor, with the chapter Crumbling floor. The engine lists crumbled cells with
the taken keys and opened locks. In the search core a crumbling cell is a hole and an item at once: stepping onto it is
an item step that marks it crumbled right away (the player can only go on by leaving it), and a box falling into it
sets its hole bit.

**Implemented (2026-12-11):** latching switches (`f g h`, for the plates `x y z`), with the chapter Latching switches.
The engine lists latched switches with the taken keys and opened locks, and doors count them with the plates of their
letter. In the search core a switch is an item: the player stepping onto it is an item step, a box ending a push on it
sets its bit, and the door counts take latched switches with the plates held by boxes.

**Implemented (2026-12-11):** limited pulls, as magnets (`m`), with the chapter Magnets. The engine counts the pulls
made (`pu` in the state); a pull is direction index + 4 in a solution. In the search core a magnet is an item, a pull is
an edge like a push while a magnet is carried (one record word counts the pulls made), the push graph behind the
distance bounds gets the pull moves too, and the frozen-box rule is off in levels with magnets.

The ideas are grouped by what they cost the level pipeline. The game state is `{p, bp, bc, fl}` (player, box
positions, box colours, filled holes; see `games/sokoban/engine.js`), and the solver, the classifier, the generator and
the stuck detection all pay for every bit that is added to it (`games/sokoban/fast.js`).

A new tile type touches: `engine.js` (rules), `fast.js` (search core, dead-position pruning), `generator.js` (placing
the tile), `endless-gen.js` (feature list), `strings.js` (names, tutorial text), the renderer in `sokoban.js`, the
`STRIP` table in `tools/lab.mjs`, and a new chapter of hand-built levels in `tools/levels/`.

## No new state (static tiles)

These leave the state key unchanged, so the solver's state space barely grows.

- **Conveyor belts** (implemented, `n s w e`, chapter Conveyor belts): anything that ends a move on one is carried along until it leaves the belt. It is "ice with a
  fixed direction" and sits naturally beside arrows, which restrict where conveyors transport.
- **Deflectors** (implemented, `/ \`, chapter Deflectors): a diagonal bumper that turns a box or player that enters it
  90° and sends it on, like ice. It turns pushes and slides into routing puzzles.
- **Fences (player-only tiles)** (implemented, `=`): the player can cross, boxes cannot. This is the cheapest way to build "the box has to
  go the long way round" puzzles.
- **Sticky targets** (implemented for plain targets, `_`): a box pushed onto one locks in place. It punishes filling targets in the wrong order and actually
  shrinks the search space.
- **Box teleporters** (implemented, `4 5 6`, chapter Box teleporters): a teleporter pair that moves boxes instead of the player.

## Derived state (computed like doors are now)

- **Inverted doors** (implemented, `I J K`, chapter Door tricks): closed while the plate is pressed. A box that starts on the plate has to be moved off, which
  pairs well with the "who stays behind" puzzles.
- **AND doors** (implemented as every-plate doors, `E F G`, chapter Door tricks): open only when all plates of that letter are held, where today any one plate is enough.
- **Laser beams** (implemented, emitters `U D L R`; shut doors stop beams, open doors let them through, deflectors turn
  them, since 2026-12-14): an emitter fires along a row or column; the beam blocks the player, and boxes block the beam. It is
  the opposite of a plate: you park a box to make a path safe.

## Small new state

- **Paint tiles** (implemented, `p q r`, chapter Paint): a box pushed onto one takes that colour. It reuses `bc`, so the engine change is tiny, and it makes
  colour a resource you manage instead of a fixed label.
- **Crumbling floor** (implemented, `:`, chapter Crumbling floor): walkable once, then it becomes a hole (which a box can refill). It makes the player's own path
  the puzzle and combines well with holes.
- **Latching switches** (implemented, `f g h`, chapter Latching switches): stepping on one flips a door permanently, one bit each. It contrasts nicely with plates, which
  only hold while occupied.
- **Keys and locks** (implemented, `k` and `H`, chapter Keys and locks): pick up a key, open a lock for good. Players already understand it, so it needs almost no
  teaching.
- **Limited pulls** (implemented as magnets, `m`, chapter Magnets): a pickup that grants one pull. A single pull can undo a deadlock, so levels can be built around
  where to spend it.
- **Exit tile** (implemented, `%`, chapter Exits): after the last box, the player must still reach an exit. It adds no state, but it changes the win
  check and makes "don't wall yourself in" part of every level.

## Expensive

- **A second character you switch to**: it makes door-holding literal, but it multiplies the state space by the number
  of floor cells. The original note said to wait for the faster solver; that solver (`fast.js`) exists now, but it
  merges positions by the area the player can reach, which a second character would complicate.
