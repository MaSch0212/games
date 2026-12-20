# Hive tilings, plan 1 of 5: the board model, octagons and blocks playable

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hive levels can be in three tilings (hexagons, octagons with squares, blocks), parsed, solved, rated and played in
the real game with Hive's look; the owner plays sample levels of both new tilings before the generator is built.

**Architecture:** One geometry module per tiling (`web/src/hive/core/tilings/`) behind one interface; `parse` builds the
board through it and stores it as `board.geo`. Everything that today assumes hexagons (rules, solver, check, Game,
renderer, patch drawing) asks `board.geo` instead. Hexagon levels parse to exactly the boards they do today.

**Tech Stack:** plain JS core (JSDoc types, `pnpm typecheck`), SolidJS, canvas 2D, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-20-hive-tilings-design.md`

**Later plans** (written after the owner plays this one): 2 the generator for both tilings and its measures; 3 campaign,
Endless (toggles), dailies and holidays; 4 the editor; 5 Go server validation and storage (needed by 3 and 4).

## Global Constraints

- `core/` stays plain JavaScript (`tools/hive/*.mjs` imports it without a build).
- A level without `tiling` is hexagons and parses, plays, hashes and renders exactly as before this plan.
- Octagons: neighbours share an edge (octagon up to 8, square up to 4); lines `s`, `e`, `se`, `sw`.
- Blocks: cells 1×1, 1×2, 2×1, 1×3, 3×1, 2×2, 2×3, 3×2, 3×3 units; neighbours touch by edge or corner; lines `s`, `e`;
  a block counts once in each row or column it covers; corner joints where two cells touch only at a corner.
- Radius: cells within two steps, the distance taken over the whole lattice (gaps count as positions, as on hexagons).
- Rings: clockwise from the top, a `-1` slot for each gap or off-board position, so a gap breaks a run as on hexagons.
- After changing `core/`: `node tools/build-daily.mjs`, `pnpm test:daily` must pass (commit `server/internal/daily/hive.js`).
- Checks per task: `pnpm typecheck`, `pnpm exec vitest run web/src/hive`; never the full `pnpm check`.
- Commit after each task (message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`); push between tasks.

## Review Focus

1. A hexagon level from `hive.json` with a hole line, a patch and a radius clue: board identical to before (rings, radius,
   lines, patches, outside) - pinned by Task 1's regression test over every campaign level.
2. A block next to a gap on one corner only: its ring has the gap as a break, so `{n}` across that corner is false -
   Task 3 test `a gap at a corner breaks a block's run`.
3. A line clue starting at a hole inside an octagon board (behind position is a gap, not off-board): counted as a hole
   line by the solver's credit (`hole` feature) - Task 4 test.
4. Tapping between an octagon and a square on a touch screen picks the cell under the finger, never the neighbour -
   Task 5 test on `pickCell`.
5. A saved in-play state of a hex level survives this change (hash unchanged); a level differing only by tiling gets a
   different hash - Task 4 test.

---

### Task 1: The geometry interface and the hexagon module

**Files:**
- Create: `web/src/hive/core/tilings/index.js`, `web/src/hive/core/tilings/hex.js`
- Modify: `web/src/hive/core/rules.js` (`parse`, `makeLine`, `centre`, `patchBadge`), `web/src/hive/levels.ts` (type)
- Test: `web/src/hive/core/tilings/hex.test.ts`

**Interfaces:**
- Produces, in `core/tilings/index.js`:
  ```js
  /** @typedef {'hex' | 'oct' | 'blocks'} TilingId */
  /** @typedef {[number, number]} Pt */
  /**
   * @typedef {object} Geometry  a tiling bound to a level's w × h
   * @property {TilingId} id
   * @property {number} w @property {number} h
   * @property {string[]} lineDirs                     hex ['s','se','sw'], oct ['s','e','se','sw'], blocks ['s','e']
   * @property {(level: object) => { pos: Pt[], idx: Int32Array }} cells   pos: each cell's anchor position (its
   *   top-left unit for a block); idx: every position of w × h to its cell or -1 (all units of a block to the block)
   * @property {(board) => number[][]} rings            clockwise from the top; -1 for a gap or off-board slot
   * @property {(board) => number[][]} radius           cells at lattice distance 1 or 2, the cell itself left out
   * @property {(board, cell: number, dir: string) => number[]} lineCells   from the cell, each cell once, to the end
   * @property {(x: number, y: number, dir: string) => Pt | null} behind   position the clue's edge faces; null off board
   * @property {(x: number, y: number) => Pt} at         centre of a position in board units (gaps too)
   * @property {(board, c: number) => Pt} centre         a cell's centre in board units (hex: cell radius 1)
   * @property {(board, c: number) => { key: string, points: Pt[] }} outline   corners relative to the centre,
   *   clockwise from the top-left; key names the shape for sprite caching ('hex', 'oct', 'sq', 'b2x3', ...)
   * @property {(board, c: number) => { a: Pt, b: Pt, nb: number, n: Pt }[]} edges   relative to the centre; n the
   *   outward unit normal; nb the cell across or -1
   * @property {(x: number, y: number, dir: string) => { x: number, y: number, rot: number }} tab   a line clue's
   *   anchor (board units) and the turn of its number
   * @property {number} maxW @property {number} maxH
   */
  export function geometryOf(level) // { tiling?, w, h } -> Geometry; no tiling -> hex
  ```
- `parse(level)` keeps its output and adds `board.geo` and `board.tiling` (`'hex' | 'oct' | 'blocks'`).
- `HiveLevel` gains `tiling?: 'oct' | 'blocks'; blocks?: string[]`.

- [ ] **Step 1: Write the failing test** `hex.test.ts`:
  - `test('hexagon boards are what they were', ...)`: for every level in `server/internal/catalog/data/hive.json`, build
    the reference with today's helpers (`ring`, `within2`, `lineFrom` from `grid.js`, as `parse` does now) and expect
    `parse(level).rings`, `.radius`, `.lines.map(l => l.cells)` equal to it, and `parse(level).geo.id === 'hex'`.
  - `test('hex geometry: centre, outline, tab', ...)`: `geo.centre` of position (1, 0) is `[1.5, √3/2]`; `outline`
    key `'hex'` with 6 points at radius 1 starting at angle 180°+60° (top-left) clockwise; `tab(0, 0, 's')` equals the
    renderer's current `tabAt` for that line (`{ x: 0, y: -(√3/2 + 0.5 + TAB_SIDE), rot: 0 }` with `TAB_SIDE = 0.16`).
- [ ] **Step 2:** `pnpm exec vitest run web/src/hive/core/tilings` - FAIL (module missing).
- [ ] **Step 3:** Implement `tilings/hex.js` by moving the bodies of `grid.js`'s `ring`/`within2`/`lineFrom` uses and the
  renderer's `EDGE`/`tabAt` maths into the module (`grid.js` keeps its exports for the generator, shapes and editor until
  plans 2 and 4); `geometryOf`; `parse` and `makeLine` through `board.geo`; `centre` in `rules.js` becomes `geo.centre`.
- [ ] **Step 4:** `pnpm exec vitest run web/src/hive` and `pnpm typecheck` - all PASS.
- [ ] **Step 5:** `node tools/build-daily.mjs && pnpm test:daily`; commit `Hive: a geometry module per tiling, hexagons first`.

### Task 2: Octagons

**Files:**
- Create: `web/src/hive/core/tilings/oct.js`, `web/src/hive/core/tilings/oct.test.ts`
- Modify: `web/src/hive/core/tilings/index.js`

**Interfaces:**
- Consumes: the `Geometry` typedef (Task 1).
- Produces: `geometryOf({ tiling: 'oct', w, h })`. Doubled coordinates: octagon at even x and even y, square at odd x and
  odd y; a mixed-parity position is never a cell. Board units: octagon apothem 1 (centres 2 apart), octagon side and
  square side `s = 2·tan(22.5°)` ≈ 0.828, so a square's half-diagonal is `s/√2` ≈ 0.586. `maxW = 29`, `maxH = 17`
  (15 × 9 octagons).
- Ring slots: octagon 8 (n, ne-square, e, se-square, s, sw-square, w, nw-square), square 4 (ne, se, sw, nw octagons).
- `lineCells` steps: `s` (0, 2), `e` (2, 0), `se` (1, 1), `sw` (-1, 1); `behind` is the position one step back.

- [ ] **Step 1: Write the failing tests** in `oct.test.ts` with a hand-made 5 × 5 level (3 × 3 octagons, 4 squares, the
  centre octagon a gap): `rings` of the corner octagon `[−1, −1, oct, sq, oct, −1, −1, −1]` in that order; a square's
  ring its 4 octagons; `radius` of a corner octagon includes the octagon two steps right across the gap; `lineCells` of
  a `se` line from (0, 0) is `[oct(0,0), sq(1,1), sq(3,3), oct(4,4)]` (the gap at (2, 2) skipped); `behind(0, 0, 'e')` is null,
  `behind(4, 2, 'e')` is `[2, 2]`; `isTogether` over a ring with honey on n and the ne square is true, on n and e (square
  between not honey) false.
- [ ] **Step 2:** run - FAIL. **Step 3:** implement. **Step 4:** run Hive tests and typecheck - PASS.
- [ ] **Step 5:** commit `Hive: octagon geometry`.

### Task 3: Blocks

**Files:**
- Create: `web/src/hive/core/tilings/blocks.js`, `web/src/hive/core/tilings/blocks.test.ts`
- Modify: `web/src/hive/core/tilings/index.js`, `web/src/hive/core/rules.js` (`serialize` writes `tiling` and `blocks`)

**Interfaces:**
- Produces: `geometryOf({ tiling: 'blocks', w, h })`; units of side 1.6 board units; `maxW = 33`, `maxH = 17` (the
  builder may lower them after Task 5 if a full board does not fit like hex 33 × 17). `cells(level)` reads `blocks`:
  `.` a 1×1 cell (or no cell where `rows` has `.`), a letter one block; a block's anchor is its top-left unit and its
  state, mark and patch are read there.
- `export const BLOCK_SIZES = [[1,1],[1,2],[2,1],[1,3],[3,1],[2,2],[2,3],[3,2],[3,3]]` (w × h in units).
- Ring: walk the unit positions around the rectangle clockwise from the one above its top-left unit (corners included),
  each to its cell or -1, consecutive equal entries collapsed into one (also across the wrap).
- `lineCells`: walk units along the row (`e`) or column (`s`), each cell once.

- [ ] **Step 1: Write the failing tests**: a hand-made 6 × 4 level with a 2 × 2 block, a 1 × 2 block, 1 × 1 cells and one
  gap unit diagonal to the 2 × 2 block:
  - `test('a 2x2 block has up to 12 neighbours and counts once in each row it covers')`;
  - `test('a gap at a corner breaks a block's run')`: the gap's slot is -1 between the two cells beside it;
  - `test('serialize keeps tiling and blocks')`: `serialize(parse(level))` deep-equals the level's
    `tiling`/`blocks`/`rows`/`marks`.
  - `levelErrors` (rules.js) reports a block letter that is not one rectangle of `BLOCK_SIZES`, a block whose units differ
    in `rows`, and a mark off a block's anchor.
- [ ] **Step 2:** run - FAIL. **Step 3:** implement (`levelErrors` per tiling: sizes from `geo.maxW/maxH`, line dirs from
  `geo.lineDirs`, octagon parity). **Step 4:** PASS. **Step 5:** commit `Hive: block geometry`.

### Task 4: Rules, solver, check and play without hexagon maths

**Files:**
- Modify: `web/src/hive/core/rules.js` (`BEHIND`, `LABEL`/`labelAt`/`linesClash`, `levelErrors` line-edge check),
  `web/src/hive/core/solver.js:51-77` (`lineConstraint` hole test, `outsideOf`), `web/src/hive/core/check.js:356-358`
  (hole in `featuresUsed`, `hasHole`), `web/src/hive/game/Game.tsx:71-75`, `web/src/hive/state/progress.ts:14`,
  `web/src/hive/state/mine.ts:46` (`layoutKey`), `tools/hive/build-levels.mjs:40-44` (id hash)
- Test: `web/src/hive/core/tilings/play.test.ts`, `web/src/hive/state/progress.test.ts` (add)

**Interfaces:**
- Produces: `export function atHole(board, line): boolean` in `rules.js` (the position `geo.behind` gives is on the board
  and a gap) - the one hole test everyone uses; `outsideOf` walks gaps through `geo` neighbours of positions (add
  `positionsAround(x, y): Pt[]` to `Geometry`; for blocks the 8 units around, for octagons the edge neighbours).
- `linesClash` compares `geo.tab` anchors (two tabs closer than 0.9 board units clash).
- Hash rule: a level's identity string appends `'|' + tiling + '|' + blocks.join('/')` only when `tiling` is set.

- [ ] **Step 1: Write the failing tests**: an octagon level and a blocks level (hand-made, about 20 cells, all capped but
  2 open cells, counts, one `{n}`, one line clue from a hole) are `isSolvable`, `rate` gives a tier, `parSeconds` > 0,
  `featuresUsed` includes `hole`; `guess` on a wrong cell counts a mistake; the progress hash of every `hive.json` level
  is unchanged (compare against the hash computed by today's function, copied into the test as the reference) and
  differs for the same rows with `tiling: 'oct'`.
- [ ] **Step 2:** run - FAIL. **Step 3:** implement. **Step 4:** Hive tests, typecheck PASS; `pnpm test:daily` after
  `node tools/build-daily.mjs`. **Step 5:** commit `Hive: rules, solver and play read the tiling`.

### Task 5: Renderer: cells, tabs, picking and outlines from the geometry

**Files:**
- Modify: `web/src/hive/game/renderer.js` (`hexPath`, `cellPath`, `cx`/`cy`, `tabAt`, `sprite`, `hitAt`, hint outline,
  shake, tip ring, hover: lines 73-140, 240-310, 372-420, 639-659, 755-790)
- Create: `web/src/hive/game/shape-path.js` with `shapePath(g, points, x, y, k)`, `standPath(g, points, x, y, k, rise)`
  and `pickCell(board, bx, by): number`
- Test: `web/src/hive/game/shape-path.test.ts`

**Interfaces:**
- `shapePath` traces an outline scaled by `k` at (x, y) (replaces `hexPath`); `standPath` is the cell plus its side
  (replaces `cellPath`): the outline and, for each edge whose outward normal points down (`n[1] > 0`), that edge set down
  by `rise`.
- Sprites are cached per `${kind}|${outline.key}|${px}`; the side is drawn for the downward edges, the sheen and rim
  for the upward ones (`n[1] < 0`), the hollow's shade as now; all from the outline, so a hex sprite is pixel-identical
  to today's (verify with a screenshot of a campaign level before and after).
- `pickCell`: the cell whose outline contains the point (ray casting), else -1; candidates from a coarse bucket grid of
  cell centres built once per board.
- Numbers on blocks scale with the cell (font × `min(cellW, cellH)` in units).

- [ ] **Step 1: Write the failing tests**: `pickCell` on the Task 2 octagon board returns the square for a point 0.1 inside
  its corner and the octagon for a point 0.1 outside it; on a blocks board it returns the 2 × 2 block for every point
  inside it; `standPath` of a square outline adds two side quads (its two lower edges).
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** tests PASS; open a hex campaign level in the browser
  (`preview_start` "games", `/hive/level/1`) and compare a screenshot with one taken before the change: same picture.
- [ ] **Step 5:** commit `Hive: the renderer draws any tiling's cells`.

### Task 6: Patch drawing and badges on any tiling

**Files:**
- Modify: `web/src/hive/game/patches.js` (whole file: `EDGE_CORNERS`, `edge()`, `patchEdges`, `NORMAL`, `LINE_EDGE`,
  `tabOf`, `badgesOf`), `web/src/hive/core/rules.js` (`patchBadge` uses `geo.centre`)
- Test: `web/src/hive/game/patches.test.ts` (extend)

**Interfaces:**
- `patchEdges(board, patch)` returns outer and inner edges from `geo.edges` (an edge is inner when `nb` is in the patch);
  edge keys become `${cell}:${index into geo.edges}`; `tabOf` calls `geo.tab`.

- [ ] **Step 1:** tests: on the octagon and blocks boards, a 3-cell patch has the outer edge count its outline has and
  one or more inner edges; its badge sits on an inner edge; existing hex patch tests unchanged.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS. **Step 5:** commit `Hive: patches drawn on any tiling`.

### Task 7: Corner joints on blocks

**Files:**
- Modify: `web/src/hive/game/renderer.js` (board layer, after the cells)
- Create: `web/src/hive/core/tilings/joints.js` with `cornerJoints(board): { x: number, y: number }[]`
- Test: `web/src/hive/core/tilings/joints.test.ts`

- [ ] **Step 1:** test: two 1×1 cells touching only at a corner give one joint at that corner; four 1×1 cells around one
  point give one joint there (not four); an empty list on hex and octagon boards.
- [ ] **Step 2:** FAIL. **Step 3:** implement `cornerJoints` and draw each as a small wax diamond (half-diagonal 0.17 units ×
  1.6, the cap's colours and edge, below the caps' sheen, above the board) - the look the owner picked in the prototype.
- [ ] **Step 4:** PASS. **Step 5:** commit `Hive: corner joints between blocks`.

### Task 8: Sample levels and a dev page to play them

**Files:**
- Create: `tools/hive/tiling-samples.mjs`, `web/src/hive/dev/tiling-samples.json`, `web/src/hive/dev/TryPage.tsx`
- Modify: `web/src/App.tsx` (route `/hive/try/:n`, only when `import.meta.env.DEV`)

**Interfaces:**
- The tool makes 6 levels (octagons and blocks, Easy, Medium, Hard): a noisy oval mask, honey about 40 % with most 0s
  turned to honey, `{n}`/`-n-`/`?` marks, line clues on about 30 % of the line starts, blocks packed in random order with
  the spec's mix; then opens start cells one at a time (an empty cell next to what is known) until `isSolvable`; keeps
  the level whose `rate` tier matches, trying seeds (time limit 20 s per level). Written with `serialize`, plus
  `id: 'try-<n>'`, `tier`, `stars` (`starLines`), `par` (`parSeconds`). Plan 2 replaces this tool and the page.
- `TryPage` renders `<Game def={...} kind="Try" num={n} back={{ href: '/hive', label: 'Hive' }} />`.

- [ ] **Step 1:** test `tiling-samples.json`: 6 levels, each `levelErrors` empty, `isSolvable`, tiers 1, 2, 3 per tiling.
- [ ] **Step 2:** run the tool; test PASS. **Step 3:** open `/hive/try/1` to `/hive/try/6` in the browser pane, play a
  few moves on each (open, mistake, line highlight, patch-free), screenshots to the owner.
- [ ] **Step 4:** commit `Hive: sample octagon and block levels to try (dev only)`; push; ask the owner to play them.
