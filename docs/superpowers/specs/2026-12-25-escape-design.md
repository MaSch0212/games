# Escape: design

A block puzzle: drag every coloured block off the field through an exit of its own colour. Inspired by games like Color
Block Jam and Shape Escape. The owner answered the open questions on 2026-12-25 (free drag; all the proposed extras and
more where they earn their place; an announcement; pushed to its own branch, no pull request) and wants no further
questions. It follows `docs/game-frame.md` in everything not said here.

## Goals

- Easy to grasp in ten seconds, hard to do in the fewest moves. The puzzle is space and order, never reflexes.
- What players praise in such games: no pressure, blocks that glide. What they complain about, left out: timers, lives, bought
  help, levels that cannot be done without it, blocks that catch on half a cell.
- Everything the other games have: campaign, daily, holidays, Endless, Workshop, tips, help, achievements,
  leaderboard, statistics, sounds, English and German.

Not goals: score modes, a clock, power-ups.

## Rules

- The field is floor of any outline, with walls inside it and gaps. An **exit** is a straight run of coloured cells in the wall.
- A **block** is one to six connected cells of one colour. A **move** is one drag: the block goes along any free way, round
  corners too, and stays where it is let go. Blocks never turn and never overlap.
- A block **leaves** when it is pushed into an exit of its colour that is as wide as the block's side and nothing stands
  between them. Getting there and leaving is one move. The level is won when every coloured block is gone.
- Undo is free and unlimited. Stars and badges are Crates': three stars within 20 % of par, two within 60 %; Flawless for three stars
  without undo, Optimal for par without undo or a tip. Par is the fewest moves there are (proven by the solver).

| Extra | Rule |
|---|---|
| Stone | Grey, belongs to no exit. May be moved, stays on the field, need not leave |
| Ice (n) | Frozen to the floor until n blocks have left |
| Arrows | The block moves along one axis only |
| Layers | At an exit of its outer colour the block loses that layer, stays there and has the inner colour |
| Key and lock | A locked block cannot move until every block with a key has left |
| Crate (n) | Stands in the way, cannot be moved, and falls apart once n blocks have left |
| Shutter | An exit that opens and shuts with every move |
| Changing exit | Has two colours; takes the other one each time a block has left the field |
| Counted exit | Takes only so many blocks, then it is shut for good |
| Frozen exit (n) | Shut until n blocks have left |
| Locked exit | Shut until every block with a key has left |
| Carpet | Coloured floor that only blocks of that colour can stand on or cross |
| Paint | A block let go on it takes its colour (stones do not) |
| Bomb (n) | The block must leave within n moves; else the level is lost (undo helps) |

Skipped: turning blocks (hard to do well with a finger while dragging), linked blocks (the same as one odd block),
one-way floor (unclear for blocks of several cells), teleporters and boosters (no gain over the above).

Crates, frozen and locked exits came later, from a second look at Shape Escape. Left out of what else it has: blocks whose
colour is hidden until others have left (guessing, unfair when moves count for stars), screws and screwdrivers (keys in
several colours), gates that open after another gate was used (hard to show), and coins, chests, spins and event collectibles.

## Approaches

- **One rules module for the game, the solver and the tools** (picked). Crates has two (engine and search core) that must be kept
  alike. Here a compiled level with typed arrays is fast enough for both.
- **Levels made backwards** (blocks put in through their exits) always can be solved, but are loose and rarely need an extra
  move. **Dense random fields, improved step by step with the solver** (picked) give the hard ones.
- **The solver** counts only the moves beyond one per exit: a block that can leave is let go at once where that can never
  hurt, which leaves a search over the few moves that make room.

## Parts

`web/src/escape/` like `web/src/hive/` (`core/`, `state/`, `game/`, `ui/`, `editor/`, `workers/`), `tools/escape/`, the server's
`daily/escape.go` and `community/escape.go` (its board counts as Crates' does, in `leaderboard/leaderboard.go`). Campaign of 710 levels, as Crates and Hive: a chapter per extra
that starts with small lessons, then mixed levels that get harder in waves. In Beta at first.
