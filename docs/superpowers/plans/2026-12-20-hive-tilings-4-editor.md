# Hive tilings, plan 4 of 5: the editor and shared levels

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A player builds, checks, fills, saves and plays octagon and block levels in the editor, and shared levels keep
their tiling on the way to other players and back.

**Architecture:** The editor's level (`EdLevel`) carries `tiling` and `blocks` like a game level. Everything in
`editor/tools.ts` and the editor paths of `game/renderer.js` that walks hexagon steps asks the level's geometry
(`geometryOf(level)`, `core/tilings/index.js`) instead: line directions, starts, edges behind, clashes, positions around,
centres (`at`), tabs, maxima. Two new geometry members fill the gaps the map found: `workShift` (how a cut moves inside
the workspace while keeping the lattice) and `pickAt` (board units to a position, the inverse of `at`). Blocks get one
new tool: drag over a rectangle of an allowed size joins its units into a block, a tap on a block splits it. The web
client then keeps `tiling` and `blocks` in every copy of a level (check, fill, shared list, pictures); the Go server
learns them in plan 5.

**Tech Stack:** SolidJS + TypeScript (`web/src/hive/editor`, `state`, `hub`), plain JS core, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-20-hive-tilings-design.md` (Editor; Rendering: "the workshop thumbnail draws
the level's own tiling"; Sound). Plans 1-3 are done.

## Global Constraints

- `core/` stays plain JavaScript; after changing it run `node tools/build-daily.mjs` and commit
  `server/internal/daily/hive.js`.
- Hexagon editing is unchanged: every existing test in `web/src/hive/editor` passes untouched (a test that pins hex
  behaviour may gain a tiling case, never lose its hex case).
- A level without `tiling` is hexagons; `tiling: 'hex'` is never stored.
- Octagon sizes are odd in both directions (the reviewer's minor from plan 2: even sizes make mirrored combs empty); the
  editor's workspace and every cut keep octagons at even/even.
- New buttons follow the app's sound rules (`data-sfx` when they open, close or toggle).
- Every user-facing string in English and German (`web/src/hive/strings.ts`).
- Shared and published levels may now carry `tiling`/`blocks`; the server rejects them until plan 5, so the publish
  button stays off for non-hex levels until then (a hint says so) - Task 7.

## Review Focus

1. A hex level saved before this plan opens, edits, saves and publishes exactly as before (no `tiling` field appears) -
   Task 1 test.
2. Moving an octagon comb in the workspace never lands it on mixed parity (cells vanish) - Task 2 test.
3. Splitting or joining a block keeps its clue and patch letter on the anchor and the state on all its units - Task 4
   test.
4. A tiling level's thumbnail in the Workshop tab is drawn in its own cells - Task 6 test.
5. A shared octagon level played from the shared list is an octagon level - Task 6 test.

---

### Task 1: The editor's level carries its tiling

**Files:** Modify `web/src/hive/editor/tools.ts` (`EdLevel`, `blank`, `keyOf`, `trim`, `untrim`, `filled`),
`web/src/hive/editor/EditorPage.tsx` (`layoutOf`), `web/src/hive/state/checker.ts` (`CheckInput`, `keyOf`, worker copy),
`web/src/hive/state/mine.ts` (`update` drops stale `tiling`/`blocks`); Tests `editor/tools.test.ts`,
`state/checker.test.ts` or `state/mine.test.ts` (add).

**Interfaces:**
- Produces: `EdLevel = { w, h, rows, marks, lines, patches?, tiling?: 'oct' | 'blocks', blocks?: string[] }`;
  `blank(w, h, tiling?)` (blocks: every row of `'.'`); `keyOf` includes `tiling` and `blocks` only when `tiling` is set
  (hex keys unchanged).
- [ ] **Step 1: Failing tests:** `blank(5, 3, 'blocks').blocks` is three rows of `'.....'`; `keyOf` of a hex level is
  what it was (pin one value) and differs for the same rows with `tiling: 'oct'`; `trim(untrim(lv))` of a blocks level
  keeps `blocks`; the checker's worker message carries `tiling` and `blocks`; `mine.update(id, name, hexLevel)` on a
  level that was blocks leaves no `tiling`.
- [ ] **Step 2: Implement; pass; commit** `Hive editor: levels carry their tiling`.

### Task 2: The workspace for every tiling

**Files:** Modify `web/src/hive/core/tilings/{hex,oct,blocks,index}.js` (new member `workShift`),
`web/src/hive/editor/tools.ts` (`WORK_W/H`, `down`, `cutOf`, `trim`, `untrim`, `toWork`, `extent`, `canPlace`,
`frameAround`, `cellsOf`, `cellCount`); Test `editor/tools.test.ts`, `core/tilings/steps.test.ts` (add).

**Interfaces:**
- Produces: `geo.workShift(dx, dy): [number, number] | null` - the move a cut may make by (dx, dy) positions keeping its
  cells on the lattice: hex as `down` today (odd-q: a column shift by an odd dx flips the row parity, so dy adjusts),
  octagons only even dx and even dy (null otherwise), blocks any. `workspace(tiling) => { w, h }` =
  `{ w: 2 * maxW + 1, h: 2 * maxH + 1 }` made odd for octagons. `cellCount` counts cells (a block once), `MIN_FILL`
  stays 7 cells.
- [ ] **Step 1: Failing tests:** for each tiling, a small comb `untrim`med into the workspace and `trim`med back is the
  same level; an octagon comb moved by (1, 0) is refused (null) and by (2, 2) keeps every cell; `canPlace` refuses an
  octagon cut wider than 29; `frameAround` of an octagon comb lists only lattice positions; `cellCount` of a level with
  one 2×2 block and two singles is 3.
- [ ] **Step 2: Implement** (hex paths return exactly what they return now); **pass; commit**
  `Hive editor: a workspace per tiling`.

### Task 3: Line clues and picking on every tiling

**Files:** Modify `web/src/hive/editor/tools.ts` (`slotFree`, `slotClear`, `spotOf`, `lineSpots`, `tapSpot`, `lineSlots`,
drop `BEHIND`/`toward` use), `web/src/hive/core/tilings/*.js` (new member `pickAt`), `web/src/hive/game/renderer.js`
(editor paths: gap outlines, `posX/posY` → `geo.at`, `slotAt`/`spotAt` → `geo.tab`, bounds over `geo.lineDirs`,
`frameView`, `pick` → `geo.pickAt`); Tests `editor/tools.test.ts`, `core/tilings/steps.test.ts`, `game/renderer` test if
one exists (else the browser check of Task 8).

**Interfaces:**
- Produces: `geo.pickAt(px, py): [x, y] | null` - the position whose shape holds the point (board units), null outside
  every position; for hex exactly today's `pick` maths. Gap outlines: `geo.gapOutline(x, y): Pt[]` (a gap's shape at a
  position: hexagon, octagon or square by parity, unit square).
- A spot (a gap or edge where a line may start) cycles through the directions `geo.lineDirs` allows there, in that order.
- [ ] **Step 1: Failing tests:** on octagons, `lineSlots` offers `e` on a row's first cell and `s` on a column's top
  cell, never a direction whose `starts` is false; on blocks, a line on a 2-unit-wide block's left edge counts along
  `e`; `tapSpot` on an octagon gap turns through its allowed directions and back to none; `pickAt` of each tiling
  returns the position whose `at` is nearest for 200 random points inside the board, and null well outside it.
- [ ] **Step 2: Implement; pass; commit** `Hive editor: line clues and picking on octagons and blocks`.

### Task 4: The block tool

**Files:** Modify `web/src/hive/editor/tools.ts` (new `joinBlock`, `splitBlock`; `paint`, `withCell`,
`addToPatch`, `removeFromPatch`, `tidyPatches`, `capsOff` per cell), `web/src/hive/editor/EditorPage.tsx` (the tool in
the tool bar for blocks levels only, its drag), `web/src/hive/strings.ts` (`tool.block`, its hint); Test
`editor/tools.test.ts` (add).

**Interfaces:**
- Produces: `joinBlock(lv, x0, y0, x1, y1): EdLevel | null` - the rectangle's units become one block when every unit
  is a cell (not a gap), no unit belongs to a block reaching outside the rectangle, and its size is allowed (the
  `blocks` geometry's sizes); the block takes the top-left unit's state, mark and patch letter (others cleared to it /
  `.`), lines starting inside it move to the anchor's row or column edge when still valid, else go. Null when not
  allowed. `splitBlock(lv, x, y): EdLevel` - every unit becomes a 1×1 cell with the block's state; the mark stays on the
  anchor, the others get the block's mark kind for an empty cell (`n`) or none for honey; the patch letter goes to all.
  `paint`, patches and caps act on the whole cell (all its units).
- [ ] **Step 1: Failing tests:** join a 2×2 of empty cells: one cell, mark on the anchor only; join over a 3×1 (not
  allowed) is null; join across an existing block that sticks out is null; split a 2×2 back: four cells, same states;
  painting honey on a block's lower-right unit makes the whole block honey; `tidyPatches` on blocks floods by cells
  (two blocks sharing an edge stay one patch).
- [ ] **Step 2: Implement; pass; commit** `Hive editor: a tool to join and split blocks`.

### Task 5: A tiling picker for a new level; the tips

**Files:** Modify `web/src/hive/editor/EditorPage.tsx` (a choice of Hexagons / Octagons / Blocks when the workspace is
empty and for "Clear"; hexagons first and default), `web/src/hive/editor/EditorTips.tsx` (a block-tool scene; the move
text without "33 × 17"), `web/src/hive/strings.ts` (`edTiling`, `edTip.block`, `edTip.move` with `{w} × {h}`);
Test `editor/EditorPage.test.tsx` (add).

**Interfaces:**
- Consumes: Task 1 `blank(w, h, tiling)`, Task 2 `workspace(tiling)`; reuses `TilingToggles`' look as a radio group
  (`role="radio"`, `data-sfx="toggle"`), not the multi-select.
- [ ] **Step 1: Failing tests:** a new editor shows the three choices with Hexagons checked; picking Blocks on an empty
  workspace makes the level a blocks level of the blocks workspace size and shows the block tool; the choice is hidden
  once a cell is painted.
- [ ] **Step 2: Implement; pass; commit** `Hive editor: choose hexagons, octagons or blocks`.

### Task 6: Generate, check, pictures and the shared list keep the tiling

**Files:** Modify `web/src/hive/core/check.js` (`fillShape` passes `tiling` and the drawn `blocks`),
`web/src/hive/core/generator.js` (`generate({ ..., blocks })`: a given block layout is kept instead of `packBlocks`),
`web/src/hive/editor/picture.ts` (`combPicture(level, size)` draws the level's tiling via `parse` + `geo.centre` +
`geo.outline`), `web/src/hive/hub/WorkshopTab.tsx` (`Picture`, background check keeps every layout field),
`web/src/hive/editor/EditorPage.tsx` (PublishDialog picture), `web/src/hive/state/shared.ts` (`SharedHiveLevel`,
`isShared`, `sharedDef` keep `tiling`/`blocks`); Tests `core/check.test.ts`, `editor/picture.test.ts` (new or add),
`state/shared.test.ts`, `generator-golden.test.ts` (unchanged).

**Interfaces:**
- Produces: `generate({ ..., blocks?: string[] })` - with `mask` and `blocks` on a blocks board, the skeleton uses the
  given blocks (the golden file stays byte-identical); `combPicture(level: Layout, size: number): string`.
- [ ] **Step 1: Failing tests:** `fillShape` of a blocks layout returns a level with the same `blocks` and `tiling`; of
  an octagon layout an octagon level; `combPicture` of an octagon level draws 8-sided and 4-sided polygons, of a hex
  level the same string as before (pin); `sharedDef` of a shared octagon level has `tiling: 'oct'`; `isShared` accepts
  `tiling`/`blocks` and refuses a bad `tiling`.
- [ ] **Step 2: Implement; pass; `node tools/build-daily.mjs`; commit** `Hive: tilings kept in generate, pictures and
  shared levels`.

### Task 7: Publishing waits for the server

**Files:** Modify `web/src/hive/editor/EditorPage.tsx` (publish off for a tiling level with a hint),
`web/src/hive/strings.ts` (`publishTilingSoon`); Test `editor/EditorPage.test.tsx` (add).

- [ ] **Step 1: Failing test:** a checked octagon level shows the publish button disabled with the hint; a hex level as
  before.
- [ ] **Step 2: Implement; pass; commit** `Hive editor: octagon and block levels publish once the server knows them`.
  (Plan 5 removes this gate with its server change.)

### Task 8: Build one of each in the browser

- [ ] Dev server: build a small octagon level and a block level (join a 2×2, a line along a row), Generate on each,
  check, save, play from the Workshop tab, see the thumbnails; hex editing still as before. localStorage backed up and
  restored. Screenshots; fixes with their tests; push.
