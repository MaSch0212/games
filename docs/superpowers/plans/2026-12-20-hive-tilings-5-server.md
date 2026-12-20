# Hive tilings 5: the server knows octagons and blocks — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Go server validates, keeps and serves octagon and block levels (own levels synced, published, listed,
dailies and holidays), so plan 4's publish gate comes off.

**Architecture:** `server/internal/community/hive.go` learns a tiling per level: `validHive` and `validHivePatches`
take it (and the blocks grid) and check each tiling's rules; `HiveLevel`, `HiveShared` and `hiveExtra` carry `tiling`
and `blocks` with `omitempty`, so a hexagon level's stored JSON stays byte for byte as before. `catalog.LayoutHash`
takes optional extra parts that a tiling level adds. The editor's publish gate goes.

**Tech Stack:** Go 1.x (`server/`), SolidJS/TypeScript (`web/src/hive/editor`).

**Spec:** `docs/superpowers/specs/2026-12-20-hive-tilings-design.md` (Level format; "The tiling counts in everything
that identifies a level"; "The Go validators learn each tiling's rules (sizes, parity, block rectangles, directions,
patches connected by that tiling's neighbours)").

## Global Constraints

- A hexagon level (no `tiling`) validates, stores, hashes and publishes exactly as before: same JSON, same hash.
- `tiling` is `"oct"` or `"blocks"` or absent; `"hex"` is never stored (treat it as invalid).
- Largest boards: hex 33 × 17, oct 29 × 17, blocks 33 × 17 (the geometries' `maxW`/`maxH`).
- Octagons: octagons at even x and even y, squares at odd x and odd y; mixed parity is always `.` in rows, marks and
  patches. Line dirs `s`, `e`, `se`, `sw`; a line on a square only `se` or `sw`.
- Blocks: `blocks` has `h` rows of `w` characters, `.` or a letter; units with one letter that touch by an edge form one
  block, a full rectangle of an allowed size (1×2, 2×1, 1×3, 3×1, 2×2, 2×3, 3×2, 3×3), all on cells, one state
  (`rows`); its mark and its patch letter on its top-left unit and `.` on the others (as `core/tilings/blocks.js`
  `blockErrors`; the spec's "same on all its units" is overruled by the shipped levels). Line dirs `s`,
  `e`.
- Patches connect by the tiling's neighbours: hex odd-q (as now); oct: an octagon's 8 (`[0,±2]`, `[±2,0]`, `[±1,±1]`),
  a square's 4 (`[±1,±1]`); blocks: the 8 units around a unit (king). A patch holds at least two cells (a block counts
  once).
- Checks: `cd server && go test ./internal/community/ ./internal/catalog/ ./internal/daily/`, `pnpm typecheck`,
  `pnpm exec vitest run web/src/hive/editor web/src/hive/state`. No full `pnpm check`.
- Commit each task; messages end `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; push.

## Review Focus

1. An old hexagon level synced and published before this plan publishes again unchanged (no `ErrPublished` from a
   changed `extra`) - Task 2 test.
2. Two blocks with the same letter that do not touch are two blocks; touching ones are refused - Task 1 test.
3. A patch made of one block is refused (one cell), of two touching blocks is kept - Task 1 test.
4. A synced octagon level comes back from `/mine` as an octagon level (the client would otherwise turn it into
   hexagons) - Task 2 test.
5. A tiling level's layout hash differs from a hexagon level with the same rows; a hexagon level's hash is unchanged -
   Task 3 test.

---

### Task 1: Validation per tiling

**Files:** Modify `server/internal/community/hive.go`; Test `server/internal/community/hive_test.go`.

**Interfaces:**
- Produces: `validHive(tiling string, rows, marks, blocks []string, lines []HiveLine) bool`,
  `validHivePatches(tiling string, rows, blocks, patches []string) bool`, `hiveBlocks(rows, blocks []string) ([][][2]int, bool)`
  (the blocks as unit lists, anchor first; false when the grid breaks a rule).

- [ ] **Step 1: Failing tests** `TestHiveOctagons`, `TestHiveBlocks`, `TestHiveTilingPatches`:
  - oct 3 × 3 `["e.e", ".e.", "e.E"]` valid; a cell at mixed parity (`"ee."`) invalid; 31 wide invalid, 29 valid;
    lines `[0,0,"e",""]` valid, `[1,1,"s",""]` (square) invalid, `[1,1,"se",""]` valid, `[0,0,"x",""]` invalid.
  - blocks (rows all `e` unless said): `blocks ["aa.","aa."]`, marks `["n.n","..n"]` valid; marks `["nnn","..n"]` (a
    clue on a non-anchor unit) invalid; `["aaa","aaa"]` (3×2) valid; `["aa.","a.."]` (L shape) invalid; `["aaaa"]`
    (4×1) invalid; `["a.."]` (a 1×1 with a letter) invalid; `["aa.aa"]` (two 1×2 blocks apart, one letter) valid;
    `["aab","aab"]` (two blocks touching, letters differ) valid; `["aaa","aaa"]` over a row with
    a `.` cell invalid; `rows ["eh"]`, `blocks ["aa"]` (two states) invalid; line `[0,0,"se",""]` invalid,
    `[0,0,"e",""]` valid; `tiling "hex"` invalid.
  - patches: oct `["a.a", ".a.", "..."]` (two octagons joined by a square) valid, `["a.a", "...", "..."]` (octagons two
    apart touch: `[2,0]` step) valid, `["a...a"]` on a 5-wide row invalid; blocks: a patch only on one 2×2 block invalid,
    on a 2×2 block and the 1×1 cell diagonal to it valid, a block with the letter on part of its units invalid.

- [ ] **Step 2: Run:** `cd server && go test ./internal/community/ -run 'TestHive(Octagons|Blocks|TilingPatches)'`.
  Expected: FAIL (compile: too many arguments).

- [ ] **Step 3: Implement.** Hex path unchanged (odd-q flood). Blocks found by flooding units of one letter over edges
  (4-neighbour). Callers (`HiveLevel.valid`) pass `l.Tiling`, `l.Blocks` (Task 2 adds the fields; add them here with
  their JSON tags if the compiler needs them first).

- [ ] **Step 4: Run** the three tests and `go test ./internal/community/`. Expected: PASS.

- [ ] **Step 5: Commit** `Server: Hive levels of octagons and blocks are checked by their own rules`.

### Task 2: Kept, synced and shared with their tiling

**Files:** Modify `server/internal/community/hive.go`; Test `hive_test.go`.

**Interfaces:**
- Produces: `HiveLevel.Tiling string \`json:"tiling,omitempty"\``, `HiveLevel.Blocks []string \`json:"blocks,omitempty"\``,
  the same on `HiveShared` and `hiveExtra`.

- [ ] **Step 1: Failing test** `TestHiveTilingKept`: sync an oct level and a blocks level (with patches), `MineHive`
  returns them with `Tiling` and `Blocks` equal; publish the blocks level, `ListHive` shows `Tiling: "blocks"` and the
  blocks; a hex level's `record().extra` is the same string as before this plan (`{"marks":[...],"lines":[...]}`, no
  `tiling` key); republishing an already published hex level returns it (no `ErrPublished`).
- [ ] **Step 2: Run, see it fail; implement** `record`, `hiveLevel`, `hiveShared`; **run** `go test ./internal/community/`.
- [ ] **Step 3: Commit** `Server: Hive levels keep their tiling when synced and shared`.

### Task 3: The tiling counts in the layout hash

**Files:** Modify `server/internal/catalog/catalog.go` (`LayoutHash(rows []string, more ...string) string`: with no
`more`, the hash as now; each part after a `"\n#"` separator), `catalog.go`'s `level` struct and Import (pass
`tiling` and the blocks rows when set), `server/internal/community/community.go` (`record` gains `hashed []string`,
the extra parts; `HiveLevel.record()` sets it), `server/internal/daily/hive.go` (`hiveLevel` gains `Tiling`, `Blocks`)
and `holiday.go` (`HolidayLevel` gains `Tiling`, `Blocks`, both `omitempty`); Test `catalog/catalog_test.go`,
`community/hive_test.go`.

**Interfaces:**
- Consumes: Task 2's fields.
- Produces: `catalog.LayoutHash(rows, parts...)`; a helper `hiveHashParts(tiling string, blocks []string) []string`
  (empty for hex; else `["tiling:" + tiling, blocks rows...]`) in `catalog` so `community` and `daily` share it.

- [ ] **Step 1: Failing tests** `TestLayoutHashTiling` (hex unchanged: `LayoutHash(rows)` equals the sha256 of the
  joined rows; `LayoutHash(rows, HiveHashParts("oct", nil)...)` differs; blocks with a different grid differ) and a
  community test that a published oct level's `levels.layout_hash` differs from a hex level with the same rows.
- [ ] **Step 2: Implement; run** `go test ./internal/catalog/ ./internal/community/ ./internal/daily/`. Expected: PASS.
- [ ] **Step 3: Commit** `Server: a Hive level's tiling counts in its layout hash`.

### Task 4: Publishing tiling levels

**Files:** Modify `web/src/hive/editor/EditorPage.tsx` (remove plan 4's gate), `web/src/hive/strings.ts` (remove
`publishTilingSoon`), `web/src/hive/editor/EditorPublish.test.tsx` (octagon level's Share button is enabled).

- [ ] **Step 1: Flip the test** (octagon level: Share enabled, title `publishTitle`); run, see it fail.
- [ ] **Step 2: Remove the gate; run** `pnpm typecheck` and `pnpm exec vitest run web/src/hive/editor`. Expected: PASS.
- [ ] **Step 3: Commit** `Hive editor: octagon and block levels can be shared`.

### Task 5: End to end

- [ ] With the Go server (dev server with backend): sign-in may not be available locally; if not, run the Go tests'
  publish path and say so. Otherwise sync and publish one octagon and one block level and play them from the shared
  list. Delete `web/public/spike-tilings.html` (the tilings are fully built). localStorage backed up and restored.
