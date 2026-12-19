# Hive: the patch clue

## Why

Hive should stay interesting across a long campaign. Its clues so far count around a cell, within two steps of a honey
cell, or along a line from the edge. The patch clue adds a different kind of reasoning: a group of cells of any shape
that holds a known number of honey cells. It is easy to explain and combines well with the counts. The owner picked it
over a cluster-size clue, a pointer clue and a distance clue, which they found too hard to read or too dense.

## Goals

- A new clue: a connected group of cells (a *patch*) with a number saying how many of its cells are honey.
- Readable at a glance on phone and desktop, with any number of its cells opened.
- Taught by its own campaign chapter, available in Endless, daily themes, holiday levels and the editor.

## Non-goals

- `{n}` and `-n-` forms on a patch. Only the plain count.
- A hidden (`?`) patch.
- Other cell grids (octagons and squares) and new shape families: separate projects, after this one.

## Anti-goals

- A board that reads as a map of regions instead of a comb with a few marked spots.
- Patches that look like line clues (a fully straight patch).
- Big levels covered in patches.

## The rule

- A patch is two or more cells, connected (each cell touches another cell of the patch). No upper size and no fixed
  shape: a bent line, a blob, anything connected.
- Its number is the count of honey cells in it. It is shown from the start and never changes.
- Patches never overlap: a cell is in at most one patch.
- Patches may touch. The editor allows it; the generator avoids it (see Generator).
- A patch may hold cells that carry other clues (counts, radius counts, line clue cells). Those clues work as before.

## The look (decided with the owner on sketches)

- A dark border along the patch's outside edges, thicker than the normal cell outline.
- The cell outlines inside the patch, between two of its cells, drawn fainter than elsewhere.
- The number in a small dark round badge on one inner edge, the shared edge nearest the patch's centre (the mean of its
  cell centres; ties go to the topmost, then leftmost edge). Every patch has at least one inner edge.
- Two touching patches share one dark border; each badge stays inside its own patch.
- It behaves like the other clues in play: pressing the badge highlights the patch's cells (the rest dims), and the badge
  goes faint once every cell of the patch is opened, as line numbers do. Tips and the help that explains a step name
  the patch like any clue.
- Drawn on the board's layers so it keeps the board's depth look; the border and badge sit above the caps.

## Level format

A third per-row string, `patches`, beside `rows` and `marks`: `.` for no patch, a letter (`a`-`z`, `A`-`Z`) for the
patch the cell belongs to. All cells of one patch share a letter; a letter forms one connected group of at least two
comb cells. Levels without patches leave it out. 52 patches per level at most, far above any cap.

Example: `"patches": ["..aa..", ".aab..", "...bb."]`.

This goes everywhere a Hive level goes: the parser and serializer (`core/rules.js`), `levelErrors`, the editor's
workspace (trim, untrim, move, compare), the saved own levels and their sync, published levels (the Go server stores
and validates it: same size as `rows`, only `.` and letters, each letter one connected group of at least two comb
cells), the shared list, daily and holiday levels, Endless and the campaign file.

## Solver, rating and tips

A patch is a sum constraint over its cells, like a line clue without the run forms: the solver reasons with it the same
way (alone and together with other clues). The rating counts the steps it needs like other clue steps of the same
difficulty. Features list a new `patch` feature (`core/features.js`, `featuresUsed`).

## Generator

- Patches are offered as clues while the level is revealed, like line clues: a patch is made by growing from a cell
  over the comb's cells in random directions.
- No fully straight patch (all cells on one line); bent shapes and blobs are preferred.
- Never overlapping; touching another patch is allowed only when nothing else fits (avoided, not forbidden).
- Caps, depending on the comb's size and the level's other features:
  - how many patches: few per level, growing slower than the cell count;
  - how many cells in patches altogether: a share of the comb that is larger on small levels and shrinks as levels grow,
    and larger when the level has few other features, smaller in levels that mix many.
  - Starting values: about one patch per 25 comb cells, and a share of cells in patches from about 35% on the smallest
    teaching levels down to about 12% on 33 x 17 combs with many features. Tuned by looking at generated levels and
    measuring as in `docs/hive-generator.md`; the result is written down there.
- Teaching levels for the chapter must need a patch to be solved (as the other chapters' teaching levels need theirs).

## Campaign and other modes

- A new chapter `patch` as the last feature chapter, after `hole` and before the challenge (the owner's choice): a help
  card and an animated example like the other chapters, two teaching levels and then Easy to Hard.
- Nothing already built changes: the eight chapters before it and the challenge keep their levels (slots are kept by
  their key). The challenge slots' feature lists stay without `patch`, so their stored levels match them. Patches appear
  in the tail from its slots not built yet, mixed with every other feature.
- Endless: `patch` joins the custom feature choices.
- Daily: a new weekly theme `patch` (`count` + `patch`), in the theme list only from a fixed start week (a Monday after
  the change ships): every earlier week keeps the theme it has today, so no week mixes two themes. A test pins the themes
  of earlier weeks. Holiday levels follow the same start date. The server bundle (`server/internal/daily/hive.js`) is
  rebuilt and `daily_test.go` updated where a level changes. *(Builder's call.)*
- Achievements: if a feature has its own achievement, the patch gets one too.

## Editor

- A new "Patch" tool with the clue tools.
- Dragging across cells with it makes one patch. Starting the drag inside a patch adds to that patch.
- Right-click, or tapping a patch cell again with the tool, takes the cell out; a patch left with one cell is removed, and
  a patch split in two by a removed cell becomes two patches.
- The number is not typed: it is counted from the honey, like the other clues.
- A drag onto a cell of another patch is refused (no overlap); touching is allowed.
- Undo, Clear, moving the comb and the 33 x 17 limit work with patches as with everything else.
- The editor tips get a short scene for the tool (touch and mouse versions, as the others).

## Order of work

1. Format, parser and drawing first, with a hand-made level the owner looks at on the real board, in the game and on a
   phone, before anything else is built on it.
2. Solver, rating, features.
3. Editor tool and tips.
4. Generator with caps, measured.
5. Campaign chapter, help card, Endless, daily theme, achievements, server validation, daily bundle.
6. Three rounds of fresh Opus reviewers who play and judge generated levels with patches (readability, fairness,
   difficulty against the rating, whether the patches feel varied and not like line clues), as was done for the level
   generator before. What each round finds is fixed before the next round starts; findings and measurements go in
   `docs/hive-generator.md`.

## Left to the builder

The exact colours and widths of the border and badge (within the look above), the cap formula's final numbers, the
help card's wording and animation, the patch letters' order, and how the patch grows in the generator.

## Approaches considered

1. A patch map: a per-row string of letters beside `rows` and `marks` (chosen). Same shape as the rest of the format, so
   trimming, moving and comparing levels need no new code paths; touching patches stay apart by their letters.
2. A list of patches, each a list of cell positions: explicit and without a letter limit, but a second way of naming
   cells beside `rows`, which every place that moves cells would have to handle on its own.

The owner left the internal choice to the builder.
