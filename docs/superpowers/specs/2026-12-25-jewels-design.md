# Jewels: a match-three game (design)

Status: decided by the builder, 2026-12-25. The owner asked for the game to be built without questions; every call below
is the builder's unless marked (owner).

## Intent

A fourth game beside Crates, Bubbles and Hive (owner): swap jewels to line up three, with puzzles, a calm Zen mode, a
Rush mode, a mode played by turning jewels instead of swapping them, and a level generator. It gets everything
`docs/game-frame.md` describes and ships as Beta.

It is a game in the match-three genre, not a copy of one. The rules of the genre are used; names, jewels, colours, art,
animations, levels and texts are our own.

## Anti-goals

- Looking like another match-three game: no other game's jewel set, palette, board frame, mode names, announcer words
  or sounds. No other game's name in text, code or data.
- A level that cannot be won. Every shipped or served level carries a solution that a test replays.
- Two jewels that only their colour tells apart.

## The jewels

Seven cut gems, faceted and shiny (owner), each a silhouette of its own:

| Char | Id | Shape | Colour |
|---|---|---|---|
| `a` | heart | heart cut | raspberry |
| `b` | drop | drop cut | apricot |
| `c` | navette | pointed oval, tilted | lime |
| `d` | baguette | upright with cut corners | turquoise |
| `e` | trillion | triangle, its sides bent out | cobalt |
| `f` | star | four-pointed star | lilac |
| `g` | hexagon | hexagon | cream |

## Rules

- A board is up to 9 × 9 cells, 8 × 8 as a rule; a position can be a gap. Jewels fall straight down, new ones come from
  above. The refill is drawn from the state's own seeded generator, so a level plays the same from the same moves.
- **Swap**: two neighbours change places if that makes a line of three or more; otherwise they swing back, at no cost.
- **Turn** (levels and the mode Whirl): a block of 2 × 2 turns clockwise. A turn is always allowed and always costs a move.
- **Cascade**: each step after the first multiplies the points of its lines.
- **Special jewels**, made where the line was made:

| Made by | Name | What it does when cleared |
|---|---|---|
| 4 in a line | Ember | clears the 3 × 3 around it |
| 5 in an L or T | Thunder | clears its row and its column |
| 5 in a line | Prism | swapped with a jewel: clears every jewel of that colour; where jewels turn, it goes off with the block it is turned in and takes the commonest colour (two in one block clear the board). Set off by another special jewel it takes that one's colour (owner), or the commonest other one when a Prism took that colour already |
| 6 or more | Aurora | clears three rows and three columns |

  Swapping two special jewels fires both together, stronger than one after the other. A special jewel hit by another
  one fires too.
- **How they look and go off** (owner): a special jewel looks charged with what it does, and moves at rest: an Ember burns, a Thunder
  crackles, a Prism shines, an Aurora has flames and lightning. Nothing goes all at once. An Ember explodes: shards fly
  away from it, the jewels around are pushed, the closer the more, and swing back. A Thunder is struck by a bolt, then
  lightning runs along its row and column, with a small push at each jewel. A Prism's sunbeam goes from one jewel to the next, in an
  order of chance. An Aurora does what an Ember and a Thunder do. Plain jewels stir too, each kind in its own way. None of it with reduced motion.
- **No move left**: a level shuffles the board (seeded, free), with new colours when no order helps; Classic shuffles in its first 30 moves and ends after them.

- **Lantern**: a jewel in a paper lantern, which lines up like any other of its colour. After each move and its cascade it
  rises a cell and changes places with what lies above; what is cleared below lets it sink again. One that rises out of
  the top row has got away, and the game is lost. Lines that the rising makes are cleared too.

## Levels

A level has a number of moves and one goal or two:

| Goal | Won when |
|---|---|
| points | the points are reached |
| collect | so many jewels of the named colours are cleared |
| frost | every frosted cell was cleared upon (one or two layers) |
| keys | every key has fallen out at the bottom |
| lanterns | so many lanterns are caught; new ones light up at the bottom, never more at a time than the level began with |
| treasure | every stone with a treasure in it is broken |
| stones | every stone is broken |
| chains | every chain is open |
| puzzle | the board is empty: nothing is refilled, the moves are exact |

Obstacles: **chain** (the jewel cannot be moved until it is in a line), **stone** (fills a cell, breaks beside a line,
one to three hits), **fuse** (a jewel that counts down each move and loses the level at 0). Each is introduced alone.

Stars by points (three lines, as in Bubbles). Flawless: three stars without undo.

**A level goes on after its goal** (the owner, 2026-12-25), whatever the goal is, until the moves are used up: a move can bring
far more than the 100 points a move left used to count for, and scores compare. Measured: levels ended with about half of the moves left, and a move
played brings a casual player 180 to 310 points. So moves left count for nothing now.

- The win is saved when the goal is reached and again with every move after it; who leaves keeps it. From then on nothing loses
  the level: a fuse that runs out or a lantern that gets away only ends it (`won` in the state, `isOver`, `core/engine.js`).
- **Finish**, a button on Pim's ledge, ends the level early once this game can earn nothing more: three stars, and the badges
  won or (after an undo) out of reach.
- A puzzle still ends with its board.
- The star lines and the Gem Cutter's number come from simulated games played to the last move (`rate`, `core/generator.js`), so three stars
  are as hard as before. `build-levels.mjs` works them out anew for the levels it keeps.

Weighed: keeping the 100 points a move, so finishing early costs less. Dropped, as stopping could then beat playing on.

**Gem Cutter** (German "Feinschliff"; in the save and on the server still the field `optimal`): won without undo, with
`craft` special jewels made by the player's own moves. What a swap or turn makes itself counts, what a cascade makes does
not (`crafted` in the state, `core/engine.js`). `craft` is one for every five moves (four on Medium), two at least, but no more than three of
four players who go for special jewels manage on that level (`rate`, `core/generator.js`); puzzles have none, so no second badge.
It took the place of Optimal, won within `par` moves, on 2026-12-25 (the owner: it was random). Measured, that was true:
few moves come from cascades nobody can foresee. A line of points was no better: who played for it reached it no more often.

**A casual game** (the owner, 2026-12-25: the levels were too hard; easy to win, three stars within reach, as in Bubbles).
The generator draws a shape, obstacles and a goal for a tier; 40 casual games and 20 keen ones are played on it. The moves
and the star lines come from the casual player, who overlooks half of the moves; the solution from the keen one.
A level that too many casual games lose is dropped. Goals that need a line at one spot or in time
(frost, chains, keys, treasure, lanterns; stones and fuses from Hard on) have a kind of jewel less, or two: more moves alone did not help, as even the keen
player waited long for the right line. The simulated player is a guess at a real one, not measured on people.
Puzzle levels are searched exhaustively, so their moves are exact; the campaign's take four swaps at most.

**After a play test** (six Sonnet agents, 2026-12-25; the owner had all of it changed):

- Stones and chains are the goal of a level that has no other (`stones`, `chains`), and at least one fuse runs out before the
  moves do. Before, such levels asked for points alone and what stood in the way could be ignored.
- A level that more than 8 % of all simulated games win within three moves is dropped. Eight levels were always over by then.
  Four kinds of jewels cascade so much that points and collecting ask for 1.6 times as much there.
- The campaign brings collecting from its fourth level on, among the basics, instead of ten levels of points alone.
- The spare moves shrink from Expert on (1, Master 0): a little tighter at the top, still casual.
- The tip shows the move that looks best for the goal (`tip`, `core/solver.js`), not the first that lines something up. Who
  only follows tips now wins 96 to 100 % of the levels of each tier; it was 30 to 45 % from Easy to Expert.

The Gem Cutter badge (`node tools/jewels/measure.mjs`), since levels go on after the goal: the casual player, who does not go for special
jewels, makes enough in 41 % of Easy games, 28 % of Medium, 26 % of Hard and Expert; the crafty one, who does, in 96 to 98 %.

The casual player on the campaign, and the same player on the first levels, before it became a casual game:

| tier | win | 2 stars | 3 stars | win at first | 3 stars at first |
|---|---|---|---|---|---|
| Easy | 95 % | 85 % | 67 % | 77 % | 20 % |
| Medium | 96 % | 88 % | 58 % | 48 % | 11 % |
| Hard | 92 % | 84 % | 46 % | 35 % | 10 % |
| Expert | 89 % | 81 % | 41 % | 19 % | 5 % |
| Master | 93 % | 83 % | 36 % | 13 % | 1 % |

## Modes

| Mode | Where | What | Board value |
|---|---|---|---|
| Classic | Endless tab | until no move is left; the multiplier grows with the points | best run, points |
| Zen | Endless tab | never ends, there is always a move, the board is kept | points of all days |
| Dig | Endless tab | three rows of ground (stones, a few jewels, treasures) lie at the bottom; once the third row from the bottom has no stone the board goes a row deeper, for 4 more moves on top of the first 25; stones get harder, the multiplier grows with the depth; ends without moves | best run, points |
| Rush | Challenges tab | 60 seconds; time jewels add some; quick lines raise a multiplier | best run, points |
| Whirl | Challenges tab | played by turning; fuses fall in, the run ends when one reaches 0 | best run, points |
| Lanterns | Challenges tab | lanterns light up at the bottom, more and more of them; the run ends when one gets away at the top; the multiplier grows with those caught | best run, points |

The Endless tab also has generated levels, as in the other games.

### Moves during a cascade

A move used to be worked out whole at once, and pressing the board again jumped to its end: a fast player saw the board
change under the finger. The owner's wish: the board follows what is shown, nothing is skipped, and a move made during a
cascade counts for it, in all six modes.

- Jewels at rest can be swapped (or turned) while others are cleared or fall. They change places at
  once (or swing back at once); what they clear comes when the bit being shown ends. Two special jewels go off alone: such a
  swap beside another move is framed until its turn comes.
- A swipe or tap on a jewel that is just landing, or towards one that is not at rest yet, waits for it, up to half a second after the
  finger is up (`WAIT_MS`): on a touch screen the gesture is often over before the jewel has landed. Then it sounds refused.
- What it lines up is the next step of the cascade, with that step's points, and keeps it going. Points grow up to the 8th step
  (`TOP_STEP`): quick moves could go on for ever. A swap that lines up nothing swings back and holds nothing up.
- Every move costs what it always does (a fuse's number, one of Dig's moves, Rush's heat). But a fuse runs out, the lanterns
  rise and the board goes deeper only once the board is still, once however many moves were made.
- Rush: when the time is up no move joins any more; the cascade under way still counts, but brings no time.
- Points count, and the board is kept, once all is still, or when the player leaves (the rest is then worked out at once).
- The "Clean Sweep" achievement (jewels cleared with a single move) leaves out cascades that several moves joined.

**The levels are left out**: their stars, tips, undo and solutions rest on one move after the other. There the board takes the
next move once the last has been shown to its end.

Approaches: only Rush (simplest, but the modes would feel different), all modes (chosen by the owner), the levels too (every
level's solution and star lines would have to follow the clock).

## Around it

Campaign, daily and holiday levels, Workshop with editor and sharing, synced progress, results, leaderboard (weighted as
Bubbles: the other casual game), achievements, help with playing scenes, sounds from the existing set, Pim beside the
board (happy at a cascade, shocked when moves run out), light and dark, reduced motion, English and German. Announced in
What's new.

## Left out

- New sound files and music: the existing set covers it (`docs/audio.md`), Jewels plays Bubbles' track.

## Approaches weighed

1. **Copy Bubbles' folder and change it**: fast, but leaves two diverging copies of the arcade and pages.
2. **Own core and renderer, shared frame, moving to `shared/` what both need** (chosen): `docs/ui-style.md` asks for it.
3. **A generic engine for all casual games**: nothing asks for it.
