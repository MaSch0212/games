# Hive: octagon and block tilings

## Why

Hive's campaign runs to about 710 levels on the same honeycomb. The owner wants two other cell grids sprinkled through it,
as a fresh breath of air and a change of look: levels whose numbers mean a little more or a little less than on hexagons,
with every clue Hive already has. Inspired by Tametsi's mixed tilings (an idea, nothing of its look taken). The owner
played a throwaway prototype of both (`web/public/spike-tilings.html`, deleted once this is built) and liked them:
octagons read much like hexagons; blocks play well, with fewer big blocks than the prototype first had.

## Goals

- Two new tilings besides hexagons, each a full Hive level type with every clue (counts, `{n}`, `-n-`, `?`, radius, line
  clues with runs and holes, patches), the 3D look, tips, Swift par, results and leaderboard as any level.
- **Octagons**: octagons with squares between them (truncated square tiling).
- **Blocks**: a square grid whose cells are rectangles of 1×1 up to 3×3 squares.
- In the campaign 20 % of the levels (about 10 % each) after each tiling's introduction, sprinkled, never a section.
- In Endless at the same rate, with a toggle per tiling; in holiday levels at the same rate; in the daily challenges as
  weekly themes (one week in five); in the editor, buildable and shareable.

## Non-goals

- Other tilings (triangles, plain squares with 4 neighbours, mixed hex tilings).
- Changing anything for hexagon levels: their format, ids, look and play stay as they are.

## Anti-goals

- A tiling that needs a different way of thinking about the clues: every rule reads the same on all three.
- Boards that are hard to read: a number must say at a glance what it counts (see Blocks: corner joints).
- Levels that are noticeably easier or harder for their tier because of the tiling.

## Approaches considered

1. **A general board, one geometry module per tiling (chosen).** The rules, solver, classifier, par and tips already work
   on a graph (`board.rings`, line cell lists, patch cell lists). Each tiling supplies its geometry: cells and their
   polygons, neighbours in ring order, line directions and how a line walks, what lies behind a line clue's edge, the
   radius set, and for drawing and the editor: centres, edges, normals, picking. Hexagons become the first such module.
   One rendering path, one editor, one generator.
2. Separate code per tiling (a second renderer, editor and generator). Faster to start, but triples every later change
   to the look or the rules, which `AGENTS.md` and the shared game frame make expensive.
3. Drawing other shapes on the hex grid (octagons as hexes with two hidden neighbours). Breaks the rule that a number
   counts what touches the cell; rejected.

## The tilings

### Octagons (decided with the owner in the prototype)

- Octagons in a square grid, edge to edge; a square (turned 45°) in each space between four octagons.
- **Neighbours**: cells that share an edge. An octagon has up to 8 (4 octagons, 4 squares), a square up to 4 (octagons).
  Octagons never touch at a corner only, so edges are all there is.
- **Ring** (for `{n}`, `-n-` and holes breaking a run): the neighbours in angle order around the cell, gaps and the
  board's edge as breaks, as on hexagons.
- **Line clues in 4 directions**: down a column and along a row (octagons only, they share edges), and the two diagonals
  (octagon, square, octagon, ...). A clue sits on the edge of the line's first cell that faces away from the line: top
  (down), left (right), upper-left (down-right), upper-right (down-left). Like hexagons, from the board's outside or
  from a hole; it counts to the board's end, holes do not interrupt it. A diagonal may start at a square.
- **Radius clue**: the cells within two neighbour steps of the honey cell (graph distance), as on hexagons.

### Blocks (decided with the owner in the prototype)

- A grid of unit squares; each cell is a rectangle covering 1×1, 1×2, 2×1, 1×3, 3×1, 2×2, 2×3, 3×2 or 3×3 units.
- **Mix** (generator): most cells small. In the prototype's final mix single squares covered about 58 % of the board,
  1×2 and 2×1 about 21 %, 2×2 about 11 %, the bigger ones the rest; roughly two 2×2 blocks per level, a 3×3 now and
  then. The owner found the first mix (big blocks over most of the board) too much; keep near the final one.
- **Neighbours**: every cell that touches by an edge or a corner. A 1×1 square has up to 8, a 2×2 block up to 12.
- **Ring**: neighbours in angle order around the cell; two in a row are joined only where they touch each other (so a
  gap, or two cells that only meet the cell at different corners, break a run).
- **Corner joints** (the owner's pick over dots on the numbers): wherever two cells touch only at a corner, a small wax
  diamond bridges them, drawn on the board as part of the comb, so the diagonal contact is always in view.
- **Line clues on rows and columns only** (diagonals through blocks read badly). A line runs along one unit row or
  column; a block counts once in every row or column it covers. A clue sits on the left edge (right) or top edge (down)
  of the unit where the line starts, from the outside or a hole.
- **Radius clue**: within two neighbour steps (graph distance). The builder checks how large these sets get around big
  blocks; if a radius set regularly passes about 20 cells, radius clues go only on 1×1 and 1×2 honey cells.

## Level format

One new field, `tiling`: `"oct"` or `"blocks"`; absent means hexagons (every level that exists keeps its form).

- **Octagons**: `rows`, `marks` and `patches` are grids as now, in doubled coordinates: octagons at even x and even y,
  squares at odd x and odd y; positions of mixed parity are always `.`. `w` and `h` are the grid's size (odd). Lines are
  `[x, y, dir, mod]` with dir `s`, `e`, `se`, `sw`.
- **Blocks**: `rows`, `marks` and `patches` are grids of units. A new per-row field `blocks` gives each unit the block it
  belongs to: `.` for a 1×1 cell (or no cell), a letter for a bigger block; units with one letter form one rectangle
  of an allowed size. A block's state (`rows`) and patch letter are the same on all its units; its mark sits on its
  top-left unit (`.` on the others). Lines are `[x, y, dir, mod]` with dir `s` or `e`, at the unit where the line starts.
- The tiling counts in everything that identifies a level: the build id hash (`tools/hive/build-levels.mjs`), the
  in-play check hash (`state/progress.ts`), `layoutKey` (`state/mine.ts`), `catalog.LayoutHash` and the Go validators
  and storage (`server/internal/community/hive.go` keeps only known fields today and would drop `tiling` and `blocks`;
  `server/internal/daily/hive.go`). The Go validators learn each tiling's rules (sizes, parity, block rectangles,
  directions, patches connected by that tiling's neighbours).
- **Sizes**: each tiling has its own largest board, fitting the screen as hex 33×17 does; the builder picks them. Board
  sizes for tiers (campaign, Endless, dailies) map from the hex sizes to a similar number of cells and aspect; measured,
  not guessed.

## Geometry module (the builder designs the interface)

What each tiling provides, so that nothing outside it knows the shape of a cell. A starting list from the map of today's
hex assumptions (`grid.js`, `rules.js`, `solver.js`, `generator.js`, `shapes.js`, `check.js`, `renderer.js`,
`patches.js`, `editor/tools.ts`, `editor/picture.ts`, `Game.tsx`, `tools/hive/show.mjs`):

- cells from a level, each with a centre, a polygon, its edges (with the neighbour across each) and corners;
- neighbours in ring order with the joins between them; the radius set;
- line directions, the walk of a line, the position behind a clue's edge (holes and the board's outside), the clue's
  anchor and angle on its edge, and when two clue tabs clash;
- picking (a point to a cell), and the editor's positions (where a cell or a clue may go, trim and move of the
  workspace, the line tool's turn through the directions at a spot);
- for the generator: positions of a board size, and a pixel centre per position (the comb families sample their field
  there, see Generator).

## Rendering

- The 3D cap, side, sheen and hollow drawn for any convex polygon from the module (today hexagon loops), so octagons,
  squares and blocks get Hive's look; the prototype's flat look is not the target.
- Hit testing, hover, the tip ring, shake, hint outline, patch borders and badges, line tabs and edge indicators through
  the module. Patch badges sit on an inner shared edge as on hexagons.
- Blocks: corner joints (above). Numbers scale with the cell (a 2×2 block's number larger).
- Pim, fit, zoom, pan and drawing order already work from centres; they stay.
- Small hexagon art elsewhere (the stats icon, the editor's tool icons, the workshop thumbnail, the daily calendar
  cells) stays hexagons; the workshop thumbnail draws the level's own tiling.

## Generator

- The comb families (`shapes.js`) are fields over pixel coordinates: they sample at each position's centre, so all twelve
  carry over. Their neighbour work (prune, fill gaps, gaps, bays, rifts, holes, symmetry, centring) goes through the
  module. Symmetry only where the tiling allows it (octagons: both mirrors; blocks: decided per mask before packing).
- Blocks: the mask is made on units, then packed with the size mix above (random order and sizes, not row by row: the
  prototype's row-by-row packing put big blocks everywhere).
- Honey, 0s (rare, as on hexagons), clues, patches (their shape rules - not straight, no wrapping, bites - through the
  module), trimming and judging as now. The tiers are the classifier's. If measuring shows a tiling's levels rate
  systematically easier or harder than they play (e.g. octagons' 8 neighbours), a per-tiling adjustment in
  `classify.js` is allowed; hexagons' ratings must not change (my call: the anti-goal on fair tiers wins over keeping
  the classifier untouched). Check after building that each tiling hits its tiers as hexagons do (`tools/hive/` measures, `docs/hive-generator.md` records them) and that a
  full-size Master stays under 60 s.

## Where the tilings appear

- **Campaign** (`core/campaign.js`): each tiling enters with one intro level, an Easy level with counts only on its
  own (the first sight of a tiling is not the moment for a new clue), and a tutorial page. Octagons come in after the
  `together` chapter, blocks after the `hidden` chapter (the builder may move them by a chapter if the levels around
  ask for it). After a tiling's intro, a fixed pattern makes about 10 % of the later slots that tiling (20 % once both
  are in), never two tiling levels in a row, never a chapter's own teaching levels. Slots that become tiling slots get
  new levels and ids (Hive is in Beta); all other built levels stay.
- **Endless** (owner): the player chooses the tilings, with a toggle for each of the three (hexagons, octagons, blocks)
  both in the custom level dialog (`hub/CustomDialog.tsx`) and on the Endless page itself (`hub/EndlessTab.tsx`), so
  someone who dislikes one can switch it off. At least one stays on. Each level draws among the tilings on, weighted
  hexagons 80, octagons 10, blocks 10 (so with all on, 20 % are new tilings; with only one on, all are that one). The
  choice is saved like the other Endless choices. No gate: tilings may come from the start (Endless has none for clue
  types either).
- **Dailies** (owner): two new weekly themes, `octagons` and `blocks`, in `THEMES` (`core/server.js`), drawn so that one
  week in five is a tiling week (about one in ten each); the clue themes share the other four in five, and the gap rule
  (`THEME_GAP`) keeps applying. A tiling week's seven levels are in that tiling, with most clue types: all of them, one
  or two dropped per day in a fixed pattern like the campaign tail's. From a start date like `PATCH_FROM`, so earlier
  weeks keep their themes. The Challenges tab names the week by its tiling instead of a clue.
- **Holidays** (owner): each holiday level is a new tiling with a 20 % chance (10 % each), drawn per level and fixed by
  its date like the rest of it; its clues are drawn as holiday levels draw them today.
- **Editor**: a tiling picker for a new level (hexagons by default); all tools work on every tiling; for blocks a tool to
  join units into a block (drag over a rectangle of an allowed size) and to split one (tap). Generate, validation,
  publishing and the shared list carry the tiling. The editor's tutorial animations gain the block tool.
- **Tutorial pages** (help): one per tiling, shown with its intro level: what counts as a neighbour (octagons: the
  squares count; blocks: corners count, shown by the joints), where line clues may sit.

## Sound

No new sound: cells open, close and fail as on hexagons. The editor's block tool and the tiling picker follow the app's
button rules (`data-sfx` where they open, close or toggle).

## Order of the work

The owner wants to play each tiling first: (1) the board model and octagons playable in the real game (a hand-made or
generated level in Endless or a dev entry), (2) blocks the same way, (3) the generator for both with its measures,
(4) campaign, Endless and dailies, (5) the editor. Each step ends with tests (the existing per-feature tests run for
every tiling where they apply) and the owner's look.

## Left to the builder

The geometry module's interface; board sizes per tiling; the exact campaign pattern; the radius rule for big blocks
(measured); how symmetry works on blocks; the editor's block tool details; Go validation details.
