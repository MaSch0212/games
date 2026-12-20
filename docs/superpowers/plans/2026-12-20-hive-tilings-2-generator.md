# Hive tilings, plan 2 of 5: the generator for octagons and blocks

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `generate({ ..., tiling })` makes octagon and block levels of every tier with every feature, as it makes
hexagon levels, and hexagon levels come out exactly as before.

**Architecture:** The comb shapes (`shapes.js`) work on a *lattice* (`core/lattice.js`): positions with a pixel centre,
neighbours, steps and mirrors, one per tiling, the hexagon lattice being today's functions. Blocks get their comb on
units, then a packer (`core/tilings/pack.js`) cuts it into blocks. From there the generator works on the parsed board:
honey, line candidates, patch shapes and start-cell spacing ask `board.geo` (three new geometry members: `next`,
`cellSteps`, `lineKeys`). A golden file pins hexagon output for fixed seeds before anything changes.

**Tech Stack:** plain JS core (JSDoc types, `pnpm typecheck`), Vitest, `tools/hive/*.mjs` for measures.

**Spec:** `docs/superpowers/specs/2026-12-20-hive-tilings-design.md` (Generator; Blocks: mix, radius rule; Level format:
sizes). Builds on plan 1 (`docs/superpowers/plans/2026-12-20-hive-tilings-1-board.md`, done).

## Global Constraints

- `core/` stays plain JavaScript; `tools/hive/*.mjs` import it without a build.
- Hexagon levels: `generate` without `tiling` (or `tiling: 'hex'`) returns byte-identical levels for the same arguments
  as before this plan (golden file, Task 1), so built levels, ids and future daily levels do not change.
- Octagon sizes are in doubled coordinates (`w`, `h` odd, octagons at even/even); block sizes in units. Largest boards:
  octagons 29 × 17, blocks 33 × 17 (plan 1's `maxW`/`maxH`).
- Blocks mix (spec): single squares about 58 % of the area, 1×2 and 2×1 about 21 %, 2×2 about 11 %, bigger the rest;
  about two 2×2 per level, a 3×3 now and then. Packed in random order, not row by row.
- Octagon combs: a square stays only with 3 or more of its 4 octagons (the owner saw dangling squares as broken).
- Symmetry: octagons both mirrors; blocks a mirrored unit mask, packing free (spec: decided per mask before packing).
- A full-size Master stays under 60 s in every tiling (`tools/hive/bench.mjs`).
- After changing `core/`: `node tools/build-daily.mjs`, `pnpm test:daily`, `cd server && go test ./internal/daily/`.
- Checks per task: `pnpm typecheck`, `pnpm exec vitest run web/src/hive`; never the full `pnpm check`.
- Commit after each task (message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`); push between tasks.
- Difficulty tuning (per-tiling classifier adjustment) is not in this plan: the owner set it for after plan 5, for all
  tilings at once. This plan measures and records only.

## Review Focus

1. A hexagon level for a seed is the same before and after (built levels, ids, the server's daily levels) - Task 1's
   golden file and the Go daily test, run after every task.
2. An octagon comb whose rim has a square touching only two octagons: pruned, never shipped - Task 2 test.
3. A block line clue whose start unit lies under a gap in the middle of a wide block's top row: a hole or outside clue
   counted down that unit's column, not refused - Task 5 test.
4. The smallest boards of the new tilings (the size `sizeFor` gives for hex 7 × 5) return an Easy level within 5 s,
   not null - Task 4 test.
5. A full-size Master octagon and blocks level under 60 s - Task 7 bench.

---

### Task 1: The hexagon golden file and three geometry members

**Files:**
- Create: `web/src/hive/core/generator.golden.json`, `web/src/hive/core/generator-golden.test.ts`,
  `tools/hive/golden.mjs`
- Modify: `web/src/hive/core/tilings/index.js` (typedef), `hex.js`, `oct.js`, `blocks.js`
- Test: `web/src/hive/core/tilings/steps.test.ts`

**Interfaces:**
- Produces, on every `Geometry`:
  - `next(x, y, dir) => [number, number] | null` the position one line step on (hex `step`, octagons `LINE[dir]`,
    blocks one unit), null off the board;
  - `cellSteps(board, a, b) => number` lattice distance between two cells, gaps counting as positions (hex: today's
    `hexDist` of their positions; octagons: fewest neighbour steps over the full lattice; blocks: Chebyshev distance
    between the two rectangles of units, 1 when they touch);
  - `lineKeys(board, c, dir) => string[]` the lines along `dir` through cell c (hex and octagons one key, blocks one per
    unit row or column it covers), so cells sharing a key lie on one line.
- Produces `tools/hive/golden.mjs`: writes the golden file from `generate` (and `shape`, all 12 styles) for fixed
  arguments; the test reads it.

- [ ] **Step 1: Write the golden tool and file from the code as it is now (before any change)**
  Cases: `generate` for `[1, 8, 6, ['count']]`, `[2, 10, 7, ['count', 'line', 'hole']]`, `[3, 12, 8, ALL]`,
  `[4, 14, 9, [...ALL, 'patch']]`, `[2, 9, 7, ['count', 'line', 'lineRun'], 'lineRun']` (teach), seeds 1 and 2,
  `timeMs: Infinity` (deterministic); `shape(makeRng(s), 15, 9, { style })` for each style, seed 3, holes 1, air 0.5,
  stored as row strings. Run `node tools/hive/golden.mjs`; commit the file before touching the generator.
- [ ] **Step 2: Write `generator-golden.test.ts`** comparing every case with the file (`toEqual`). Run: passes.
- [ ] **Step 3: Write the failing tests in `steps.test.ts`**
  ```ts
  test('hex cellSteps is the hex distance of the positions', /* every pair of a full 7 × 5 board equals the old hexDist */);
  test('octagon cellSteps', () => { /* full 9 × 9 board: (0,0)-(2,0) 1, (0,0)-(1,1) 1, (0,0)-(2,2) 2, (1,1)-(3,1) 2,
    (0,0)-(4,0) 2, (0,0)-(4,2) 3 */ });
  test('blocks cellSteps: rectangles', () => { /* 2×2 block at (0,0) and a 1×1 at (2,1): 1; at (3,0): 2; at (2,2): 1 */ });
  test('next walks a line', () => { /* hex = step(); oct (0,0,'se') → (1,1), (0,0,'s') → (0,2); blocks (0,0,'e') → (1,0); off board → null */ });
  test('lineKeys', () => { /* blocks: a 2×1 block at (1,0) has keys for columns 1 and 2 along 's', row 0 along 'e';
    two hex cells in one column share the 's' key; octagon and square on one diagonal share the 'se' key */ });
  ```
  Run: `pnpm exec vitest run web/src/hive/core/tilings/steps.test.ts` → FAIL (`next` is not a function).
- [ ] **Step 4: Implement the three members** in each module (octagon `cellSteps`: breadth-first over the full lattice
  from a, cached per board by a; keep it simple). Add them to the typedef.
- [ ] **Step 5: Run** the steps and golden tests, typecheck: PASS.
- [ ] **Step 6: Commit** `Hive: geometry steps, line walks and line keys; a golden file for hexagon levels`.

### Task 2: Comb shapes on any lattice

**Files:**
- Create: `web/src/hive/core/lattice.js`
- Modify: `web/src/hive/core/shapes.js`
- Test: `web/src/hive/core/shapes.test.ts` (add)

**Interfaces:**
- Produces `latticeOf(tiling, w, h)` in `core/lattice.js`, a `Lattice`:
  `{ tiling, w, h, size /* positions that can hold a cell */, valid(i), centre(x, y) => [X, Y] /* any integer x, y,
  off-board too */, around(i) => number[] /* ring order, -1 off board */, full(i) /* around(i).length */,
  dist(i, j), flipY(x, y) => number | null, flipX(x, y) => number | null, shift /* [dx, dy] centring moves by */,
  holeForms(size) => number[][] /* paths of ring indices from the hole's centre */, heading(i, j) /* angle i → j */ }`.
  Hexagons: exactly today's `px`/`py`, `DIRS`/`step`, `dist`, `flipY`, mirror on odd widths, shift `[2, 1]`, `HOLES`.
  Octagons: centre `(x, y)`, `around` = plan 1's ring steps on the board, mirrors `w - 1 - x` / `h - 1 - y` (w, h odd),
  shift `[2, 2]`. Blocks: unit centres `(x · UNIT, y · UNIT)`, king neighbours clockwise from the top, mirrors any w/h,
  shift `[1, 1]`.
- `shape(rng, w, h, opts)` gains `opts.tiling` (default `'hex'`); every helper (`fit`, `centre`, `pickSymmetry`,
  `symmetrise`, `largest`, `prune`, `fillGaps`, `lace`, `rift`, `pieces`, `bite`, `punch`) takes the lattice.
  Rules carried over: prune a cell with 2 or fewer cell neighbours (on octagon boards this is also the square rule);
  fill a gap with at least `ceil(5/6 · full)` cells around; "inside" = all `full` neighbours are cells; a rift on hex
  turns by ring index as now, elsewhere follows `heading` and turns by an eighth now and then; thresholds that read
  `w * h` read `size`.

- [ ] **Step 1: Write the failing tests**
  ```ts
  test('octagon combs: no position of mixed parity, every square with 3+ octagons, one piece or pieces of a fair size', /* 12 styles × 3 sizes (9×7, 17×11, 29×17) × 2 seeds */);
  test('blocks combs on units: every style gives a comb of at least a third of the board', /* 13×9 and 33×17 */);
  test('mirrored octagon and blocks combs are their mirror images', /* symmetry: 'vertical' | 'horizontal' | 'both' */);
  test('a square at the rim touching two octagons is pruned', /* hand mask, prune via shape with fill 1 on a tiny board */);
  ```
  Run → FAIL (`tiling` ignored: hexagon masks).
- [ ] **Step 2: Implement `lattice.js`** and move `shapes.js` onto it (hex branch = old code paths, so the golden
  shapes stay).
- [ ] **Step 3: Run** shapes and golden tests: PASS. Typecheck.
- [ ] **Step 4: Commit** `Hive: comb shapes on octagon and block lattices`.

### Task 3: Packing block combs

**Files:**
- Create: `web/src/hive/core/tilings/pack.js`
- Test: `web/src/hive/core/tilings/pack.test.ts`

**Interfaces:**
- Produces `packBlocks(rng, mask, w, h) => string[]` the `blocks` rows for a unit mask (`.` for 1×1 and gaps, a letter
  per bigger block, edge-touching blocks lettered apart). Units in random order; each takes a size drawn from weights
  `1×1 66, 1×2 10, 2×1 10, 2×2 6, 1×3 2, 3×1 2, 2×3 1.5, 3×2 1.5, 3×3 1` (the samples' weights, which the owner played)
  when it fits inside the mask on free units, else 1×1.

- [ ] **Step 1: Write the failing tests**
  ```ts
  test('packed blocks are valid', /* 30 seeds, full and shaped masks: levelErrors of the level is [] */);
  test('the mix stays near the owner\'s', () => { /* 200 packings of a full 13 × 9: area of 1×1 in [0.50, 0.66],
    of 1×2 + 2×1 in [0.15, 0.27], of 2×2 in [0.06, 0.16]; 2×2 blocks per level 1..4 on average */ });
  ```
  Run → FAIL (module missing).
- [ ] **Step 2: Implement** (the letter rule as `tools/hive/tiling-samples.mjs` does it). Run: PASS.
- [ ] **Step 3: Commit** `Hive: pack a block comb into blocks`.

### Task 4: The generator builds any tiling's board; honey on its cells

**Files:**
- Modify: `web/src/hive/core/generator.js` (`generate`, `attemptOnce`, `layout`, `nests`, `imbalance`, `zeroField`)
- Test: `web/src/hive/core/generator-tilings.test.ts`

**Interfaces:**
- Consumes `shape(..., { tiling })`, `packBlocks`, `geo.cellSteps`.
- Produces `generate({ ..., tiling = 'hex' })`; the level carries `tiling` (and `blocks`) via `serialize`.
  `layout` becomes `skeleton(rng, tiling, mask, w, h)` (all cells empty and capped, marks on anchors) then
  `layHoney(rng, board, tier)` on `board.rings` and `geo.cellSteps`: the same steps, thresholds and rng draws as today,
  in cell order (for hexagons cell order is position order, so the golden levels hold). Imbalance by cell centres in
  board units; the "board too small" check compares the comb's positions with the lattice's `size`.

- [ ] **Step 1: Write the failing tests**
  ```ts
  for (const tiling of ['oct', 'blocks']) {
    test(`${tiling}: Easy, Hard and Master levels, sound`, /* 13×9-ish sizes, ['count'], ALL, [...ALL,'patch']: not null,
      levelErrors [], isSolvable, level.tiling === tiling */);
    test(`${tiling}: honey 35-62 % of the cells, under 5 % show 0`, /* 10 seeds */);
    test(`${tiling}: the smallest board gives an Easy level within 5 s`, /* sizeFor(tiling, 7, 5) - Task 6; until then 9×7 / 9×7 */);
  }
  ```
  Run → FAIL (hexagon levels come back).
- [ ] **Step 2: Implement.** Run the new tests and the golden test: PASS.
- [ ] **Step 3: `node tools/build-daily.mjs`, `pnpm test:daily`, Go daily test.** Commit
  `Hive: the generator builds octagon and block boards`.

### Task 5: Line clues, patches and start cells through the geometry

**Files:**
- Modify: `web/src/hive/core/generator.js` (`lineCandidates`, `span`, `crossesOutside`, `adjacent`, `outsideGaps`,
  `straightCells`, `runShare`, `wraps`, `apartFrom`, start-cell spacing in `grow`, radius pool)
- Test: `web/src/hive/core/generator-tilings.test.ts` (add)

**Interfaces:**
- Consumes `geo.next`, `geo.behind`, `geo.starts`, `geo.lineDirs`, `geo.lineKeys`, `geo.cellSteps`, `outsideOf`.
- Line candidates start at every position of a cell where `starts` holds and `behind` is not a cell (blocks: so only
  the top row / left column of a block, any unit of it); `makeLine(board, c, dir, mod, at)` with that position.
  `span` = positions walked; "jumps" = a gap position between the line's first and last cell.
  `straightCells` = all cells share a `lineKeys` key in one direction; `runShare` = longest run of cells next to each
  other along a line walk, over the count; `wraps` = a position outside the patch with at least `ceil(2/3 · full)` of
  its neighbours in it. Blocks radius pool: honey cells whose radius set has at most 20 cells (spec: radius on big
  blocks; record the measured sizes in Task 7).

- [ ] **Step 1: Write the failing tests**
  ```ts
  test('octagon levels use line clues in all four directions', /* 20 seeds × ['count','line']: dirs seen ⊇ s, e, se, sw */);
  test('a block line may start at any unit of a block\'s top row, below a gap too', /* hand board: a 3×1 block under a
    hole at its middle unit: lineCandidates (exported for tests) holds [middle unit, 's'] as a hole line */);
  test('patches on new tilings: not straight, not wrapped, connected', /* 10 seeds each, [...ALL, 'patch'] */);
  test('no two line clues of a generated level clash; every start passes levelErrors', /* 20 seeds each tiling */);
  test('blocks: radius clues only on honey cells with at most 20 cells in reach', /* 10 seeds, ['count','radius'] */);
  ```
  Run → FAIL.
- [ ] **Step 2: Implement.** Run new tests and golden: PASS.
- [ ] **Step 3: Daily bundle and checks.** Commit `Hive: line clues, patches and start cells on any tiling`.

### Task 6: Board sizes per tiling

**Files:**
- Create: `web/src/hive/core/sizes.js`
- Test: `web/src/hive/core/sizes.test.ts`

**Interfaces:**
- Produces `sizeFor(tiling, w, h) => { w, h }`: the tiling's board for a hex board of w × h: about as many cells when
  it fits (octagon boards hold about two cells per octagon; blocks about 0.75 cells per unit with the mix above), the
  same aspect in board units (hex: `1.5 w` × `√3 h`), clamped to the tiling's largest; octagon w and h odd; hex returns
  its input. Plan 3 maps campaign, Endless and daily sizes through it.

- [ ] **Step 1: Write the failing test**
  ```ts
  test('sizes per tiling', () => { /* for hex sizes 7×5, 10×7, 12×8, 14×9, 16×10, 22×12, 33×17: result within max, oct odd;
    full-board cell count within ±25 % of w·h unless clamped; aspect within ±20 %; hex unchanged */ });
  ```
- [ ] **Step 2: Implement; PASS.** Use it in Task 4's smallest-board test. Commit `Hive: board sizes per tiling`.

### Task 7: Measures, the sample levels from the generator, the doc

**Files:**
- Modify: `tools/hive/sample.mjs`, `tools/hive/bench.mjs` (a `--tiling` flag, sizes through `sizeFor`),
  `tools/hive/tiling-samples.mjs` (levels from `generate`), `web/src/hive/dev/tiling-samples.json`,
  `docs/hive-generator.md` (a section "Octagons and blocks (date)")

- [ ] **Step 1: Bench** a full-size Master per tiling, 3 seeds: `node tools/hive/bench.mjs --tiling oct --w 29 --h 17`
  and `--tiling blocks --w 33 --h 17`. Expected: max under 60 s each; if not, find the cost (radius sets, line count)
  and fix before going on.
- [ ] **Step 2: Sample** each tiling (`node tools/hive/sample.mjs <out> --tiling oct`, then blocks): per tier how often
  the asked tier is hit (`off` 0) against hexagons on the same sample, times, clue counts; blocks radius set sizes
  (median and largest per block size). Record in the doc with the decision on the radius rule; note any tier a tiling
  misses systematically for the difficulty work after plan 5.
- [ ] **Step 3: Remake the six samples with the generator** (`tiling-samples.mjs`: `generate({ tiling, tier, ...sizeFor })`,
  same output shape and test). Run `pnpm exec vitest run web/src/hive/dev`.
- [ ] **Step 4: Play** one sample of each tiling in the browser pane (the dev page); screenshot.
- [ ] **Step 5: Commit** `Hive: measures for octagon and block levels; samples from the generator`; push.
