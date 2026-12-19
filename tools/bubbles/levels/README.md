# Bubbles: hand-built tutorial levels

The campaign starts each chapter with three hand-built levels, before its generated ones:

1. the chapter's special alone, in its simplest use (at most 11 rows, 3 colours, par 3 to 5, set off within the first 3 shots);
2. the same special used another way (at most 11 rows, 4 colours, par 3 to 6);
3. a small puzzle (at most 14 rows, 4 colours, par 3 to 7), which may hold a special of an earlier chapter.

Basics teaches matching three, cutting loose, and bank shots and the swap, with no specials.

`tutorials.json` is the source. `tutorials.built.json` is what `node tools/bubbles/hand.mjs` makes from it. Do not edit
the built file by hand.

## The source

```json
{ "levels": [ { "chapter": "blast", "name": "Blast!", "seed": 1, "rows": ["...", "..."] } ] }
```

The levels go in campaign order, three per chapter. Optional fields:

- `pegs`: `[[x1, y1, x2, y2], ...]`, as in `engine.js`. Their middle sits between the lowest row and the cannon.
- `powers`: `true` turns the power meter on.

The fireflies goal is not written: it comes from the cells.

`seed` sets the order of the shot colours. Pick one where the intended solution flows (see `--seeds` below).

Each row is a string. Even rows have 11 cells, odd rows 10. Row 0 is the ceiling.

A row with no spaces is the engine's characters (`engine.js` `cellChar`). A row with spaces is split into tokens, one
per cell. A token is one of these:

- an engine character: `.` empty, `1`-`6` colours, `S` stone, `B` blast, `W` wild, `X` bomb, `C` cloud, `G` glass;
  `H` `R` `L` turning breaker (across, `/`, `\`); `a`-`f` row breaker of colour 1-6;
- a name for a special that has no letter of its own (`c` is a colour 1-6):

| token | cell |
| --- | --- |
| `ic` | ice of colour c |
| `kc` | key of colour c |
| `lc` | lock of colour c |
| `fc` | firefly in a bubble of colour c |
| `nK` | countdown with K shots to go (1-9) |
| `mcd` | chameleon of colour c, turning to d |
| `P` | paint bucket |

## Checks

`node tools/bubbles/hand.mjs` checks every level as the generator checks a tutorial:

- the editor's checks (`levelErrors`) and the placement rules (`ruleBreaks`);
- the chapter's special is there, and nothing from a later chapter. On level 1 nothing else is there either; stones are
  allowed from the stone chapter on.
- it solves the level, judges it with tier 1's rules (`judge.js`), and replays the solution;
- the special is used (`specialChecks`), and on level 1 within the first 3 shots and with a big shot.

It prints a table, writes the built file only when every level passes, and exits 1 otherwise.

- `--only <chapter>` builds one chapter without writing.
- `--show <chapter>` prints each level and the shots of its solution.
- `--seeds <chapter>/<n> [--from 1 --to 300]` tries seeds for one level, best first.

The script runs at below-normal priority.
