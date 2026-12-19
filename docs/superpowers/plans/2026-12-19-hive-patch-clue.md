# Hive patch clue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new Hive clue, the patch: a connected group of cells with a dark border and a number saying how many of its
cells are honey, in the format, game, solver, editor, server, generator and campaign.

**Architecture:** Patches are a third per-row string (`patches`) beside `rows` and `marks`. `core/rules.js` parses it
into `board.patches`; the solver adds each as a sum constraint (kind `patch`, source key `p<i>`), like a line clue. The
renderer draws the border and badge on its static layer and treats `p<i>` like `l<i>` for hints and tips. The generator
offers patches as clues in `grow()` under size- and feature-dependent caps.

**Tech Stack:** plain JavaScript in `web/src/hive/core/` (no TypeScript there), SolidJS + TypeScript in the UI, canvas
renderer, Go server, Vitest, `go test`.

**Spec:** `docs/superpowers/specs/2026-12-19-hive-patch-clue-design.md`

## Global Constraints

- `web/src/hive/core/` stays plain JavaScript (`tools/hive/*.mjs` import it without a build).
- After changing `web/src/hive/core/`, run `node tools/build-daily.mjs` and commit `server/internal/daily/hive.js`;
  `pnpm test:daily` checks it.
- Checks per change: `pnpm typecheck`, `pnpm exec vitest run <files or folder>`, `pnpm test:go` for the server. Never the
  full `pnpm check` unasked.
- Hive is Beta and already has a changeset: no new changeset.
- Every new button is heard: `data-sfx` where it opens, closes or toggles something.
- Long runs (level builds, measurements) at below-normal priority on 2 cores:
  `cmd //c "start /b /wait /belownormal /affinity 0x3 node ..."`.
- Commit each task (or noteworthy step) on its own, tests passing first (chain with `&&`), and push; messages end with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never `git add -A`, never bare `git stash`, never commit a
  partially built `hive.json`.
- Restore localStorage changed in browser checks and reset the viewport to desktop afterwards.
- Format: `patches[y][x]` is `.` or a letter `a-z`/`A-Z`; a letter's cells form one connected group of >= 2 comb cells;
  levels without patches leave the key out.
- Look: dark border along the patch's outer edges (thicker than cell outlines), fainter outlines between its own cells,
  the number in a small dark round badge on the inner edge nearest the patch centre (mean of cell centres; ties: topmost,
  then leftmost edge).
- Generator: no fully straight patch, no overlap, touching avoided not forbidden, caps on patch count and on cells in
  patches by comb size and number of other features (starting values: ~1 patch per 25 comb cells; share of cells from
  ~35% on the smallest teaching levels to ~12% on 33x17 with many features).
- Chapter `patch` last among feature chapters (after `hole`, before `challenge`); the challenge's slots keep their
  feature lists without `patch`; built levels do not change.
- Daily theme `patch` only from a fixed start Monday on; earlier weeks keep their themes.
- Achievements: Hive has no achievement per feature, so the patch gets none (the spec's "if a feature has its own
  achievement" does not apply).

## Review Focus

1. A patch whose cells all open before the player reads it: the badge fades, no stale highlight stays lit.
2. Touching patches in the editor and in levels from other players: each badge stays inside its own patch, the shared
   border is drawn once, clicking a badge lights only its own patch.
3. Moving or trimming the comb in the editor with patches near the cut edge (odd column shift): patch letters move with
   their cells and stay connected.
4. Old saved own levels, synced levels and shared levels without `patches`: load, play, edit and publish unchanged.
5. A patch cell that is also a line clue's cell or carries a count: both clues still drawn readably, both work.

Each of these gets its test in the task that owns the code (marked "Review Focus N").

---

### Task 1: Format and rules

**Files:**
- Modify: `web/src/hive/core/rules.js` (header comment, `parse`, `serialize`, `levelErrors`)
- Test: `web/src/hive/core/rules.test.ts`

**Interfaces:**
- Produces: `board.patches: { id: string, cells: number[] }[]` (letter, cells in reading order) from `parse(level)`;
  `serialize(board)` writes `patches` only when `board.patches.length`; `patchBadge(board, patch): [number, number]`
  (the two cells sharing the badge's edge); `levelErrors` adds `'patchShape'` (a letter in fewer than 2 cells or not
  connected) and `'size'` for a `patches` row of the wrong length or a character other than `.`/letters, and
  `'patchGap'` (a letter on a gap).

- [ ] **Step 1: Write the failing tests**

```ts
test('patches parse and serialize back; a level without them keeps no key', () => {
  const lv = { w: 4, h: 2, rows: ['eehe', 'ehee'], marks: ['nn.n', 'n.nn'], lines: [], patches: ['.aa.', '.aa.'] };
  const b = parse(lv);
  expect(b.patches).toEqual([{ id: 'a', cells: [1, 2, 5, 6] }]);
  expect(serialize(b).patches).toEqual(['.aa.', '.aa.']);
  expect('patches' in serialize(parse({ ...lv, patches: undefined }))).toBe(false);
});
test('a patch is one connected group of two or more comb cells; touching patches are fine', () => {
  const lv = (patches: string[], rows = ['eeee', 'eeee']) => ({ w: 4, h: 2, rows, marks: ['nnnn', 'nnnn'], lines: [], patches });
  expect(levelErrors(lv(['a..a', '....']))).toEqual(['patchShape']);
  expect(levelErrors(lv(['a...', '....']))).toEqual(['patchShape']);
  expect(levelErrors(lv(['aa..', '....'], ['.eee', 'eeee']))).toContain('patchGap');
  expect(levelErrors(lv(['aa.', '....']))).toEqual(['size']);
  expect(levelErrors(lv(['aabb', '....']))).toEqual([]);
});
```

Plus a `patchBadge` test on `['.aa.', '.aa.']`: the expected pair is the shared edge nearest the patch's mean centre
(work it out by hand from the odd-q centres `x * 1.5`, `(y + (x & 1) * 0.5) * sqrt(3)`; top-most on a tie).

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm exec vitest run web/src/hive/core/rules.test.ts` — Expected: FAIL (`patches` undefined).

- [ ] **Step 3: Implement** in `rules.js`: parse `level.patches` (absent: `[]`), connectivity by `rings`, the errors
  above, `serialize` and `patchBadge` (edge = two patch cells that are ring neighbours; distance from the midpoint of
  their centres to the patch's mean centre, using the same odd-q centres as `labelAt`).

- [ ] **Step 4: Run them and see them pass**, then `pnpm exec vitest run web/src/hive` (nothing else breaks).

- [ ] **Step 5: Commit** (`node tools/build-daily.mjs` first, commit `server/internal/daily/hive.js` with it).

### Task 2: Drawing, highlight and taps — owner checkpoint

**Files:**
- Modify: `web/src/hive/game/renderer.js` (`drawLayer`, `hintCells`, `hitAt`, framing of tabs), `web/src/hive/game/Game.tsx`
  (hint key for a `patch` hit, line ~195), `web/src/hive/core/tips.js` (`seen()` keeps `p…` visible)
- Create: `web/src/hive/core/fixtures/patch-preview.json` (a hand-made 10x7 level with three patches: a bent one, a blob,
  two touching, one patch cell under a line clue, one patch cell with a count)
- Test: `web/src/hive/game/renderer.test.ts` (new; pure helpers only) or extend an existing test of the hit logic

**Interfaces:**
- Consumes: `board.patches`, `patchBadge` (Task 1).
- Produces: hint/tip key `'p' + i`; `hitAt` returns `{ kind: 'patch', i }` within 0.45 radii of the badge; renderer
  method `badgePoint(i): [number, number]` like `tabPoint`.

- [ ] **Step 1: Failing test:** the cells lit for hint `p0` are exactly the patch's cells; `hitAt` at the badge's screen
  point returns `{ kind: 'patch', i: 0 }`, at a cell centre inside the patch returns the cell (Review Focus 2: on two
  touching patches, the badge of the second returns `i: 1` and lights only its cells); Review Focus 5: on the fixture, the line clue's tab over a patch cell
  still returns its `line` hit and the badge its `patch` hit, and neither drawing covers the other's number).
- [ ] **Step 2: Run, see it fail.**
- [ ] **Step 3: Implement** the look from Global Constraints: faint inner outlines, dark outer border (one path for all
  patches, shared edges drawn once), badge drawn after caps; badge text faint when every cell of the patch is open
  (Review Focus 1), dimmed like line tabs when a hint lights other cells; `Game.tsx` maps a `patch` hit to `'p' + i`.
- [ ] **Step 4: Run tests, `pnpm typecheck`.**
- [ ] **Step 5: Show the owner.** Put the fixture into the own levels of the browser pane (snapshot localStorage
  first), open it in play on desktop and in the mobile viewport, screenshot capped, half open and with a hint lit, and
  ask the owner whether it reads well. Adjust until they approve. Restore localStorage, reset the viewport.
- [ ] **Step 6: Commit** after approval.

### Task 3: Solver, rating and features

**Files:**
- Modify: `web/src/hive/core/solver.js` (a `patchConstraint`, added with the line clues; `addPatch(p)` for the
  generator), `web/src/hive/core/check.js` (`featuresUsed` adds `'patch'` in the order list after `'hole'`),
  `web/src/hive/core/features.js` (`'patch'` last), `web/src/hive/core/classify.js` only if a step kind list needs it
- Test: `web/src/hive/core/solver.test.ts`, `web/src/hive/core/check.test.ts`

**Interfaces:**
- Produces: constraint `{ cells, count, mod: NONE, order: null, ring: false, kind: 'patch', plain: 'patch', src: 'p' + i }`;
  `solver.addPatch(patch)`; feature name `'patch'`.

- [ ] **Step 1: Failing tests:** a level only solvable with a patch (a 2-cell patch with number 1 next to an open count
  that leaves exactly those two cells) solves, and its steps' kinds include `'patch'`; without the `patches` key it does
  not solve; `featuresUsed` lists `'patch'`; a tip on that level names `'p0'` in `from`.
- [ ] **Step 2: Run, see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `pnpm exec vitest run web/src/hive`** (all pass), `node tools/build-daily.mjs`.
- [ ] **Step 5: Commit** with `server/internal/daily/hive.js`.

### Task 4: Saving, syncing, sharing and the server

**Files:**
- Modify: `web/src/hive/state/mine.ts` (`Layout` gets `patches?: string[]`; `isLevel` accepts it; `playable` passes it),
  `web/src/hive/state/shared.ts` (`SharedHiveLevel.patches?`, `isShared`, `sharedDef`), `web/src/hive/state/server-level.ts`
  and `daily.ts`/`holiday-levels.ts` validators where they check rows/marks, `web/src/hive/levels.ts` type,
  `server/internal/community/hive.go` (`Patches []string` with `json:"patches,omitempty"` on `HiveLevel`, `HiveShared`,
  `hiveExtra`; `validHive(rows, marks, patches, lines)`: same size as rows, `.` or letters, letters only on comb cells,
  each letter one connected group of >= 2 cells, odd-q neighbours as in `grid.js`)
- Test: `web/src/hive/state/mine.test.ts`, a new case in `web/src/hive/hub/WorkshopTab.test.tsx` for a shared level with
  patches, `server/internal/community/hive_test.go` (or the existing test file for Hive)

- [ ] **Step 1: Failing tests:** an own level with patches round-trips through the store and its sync body; a shared
  level with patches lists and plays (`sharedDef` keeps them); Go: a level with a split letter, a one-cell letter, a
  letter on a gap or a short row is invalid, touching patches valid, a level without `patches` valid (Review Focus 4).
- [ ] **Step 2: Run, see them fail** (`pnpm exec vitest run web/src/hive/state web/src/hive/hub`, `pnpm test:go`).
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them and see them pass**, `pnpm typecheck`.
- [ ] **Step 5: Commit.**

### Task 5: Editor tool and tips

**Files:**
- Modify: `web/src/hive/editor/tools.ts` (`EdLevel.patches?: string[]`; `ToolId` gets `'patch'`; `TOOL_GROUPS` clue
  group; `blank`, `cellsOf`, `trim`, `untrim`, `toWork`, `sameLevel`, `paint` (a gap erases the patch letter), `tidy`
  (drops one-cell patches, splits disconnected ones into new letters)), `web/src/hive/editor/EditorPage.tsx` (drag with
  the patch tool; right-click or a tap on a patch cell removes it), `web/src/hive/editor/EditorTips.tsx` (a patch scene,
  touch and mouse), `web/src/hive/editor/picture.ts` if it draws clues, `web/src/hive/strings.ts` (en and de:
  `tool.patch`, tips text, `feat.patch.*`), `web/src/hive/game/renderer.js` editor mode (draws patches as in play)
- Test: `web/src/hive/editor/tools.test.ts`, `web/src/hive/editor/EditorTips.test.tsx`

**Interfaces:**
- Produces: `addToPatch(lv, x, y, id | null): EdLevel` (null: a new letter, the first unused); `removeFromPatch(lv, x, y): EdLevel`;
  `patchAt(lv, x, y): string | null`. A cell of another patch is refused (returns `lv` unchanged).

- [ ] **Step 1: Failing tests:** a drag over three cells makes one patch; a drag starting inside patch `a` adds to `a`; a
  cell of patch `b` is refused; removing the middle cell of a 3-cell line leaves two one-cell pieces, both dropped; removing the middle of a 5-cell line gives two 2-cell patches with different letters; turning a
  patch cell into a gap removes it from the patch; trim/untrim with an odd column shift keeps every letter on its cell
  and connected (Review Focus 3); `sameLevel` sees a patch change; the tips list a patch scene.
- [ ] **Step 2: Run, see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `pnpm exec vitest run web/src/hive/editor`, `pnpm typecheck`;** check in the browser pane on desktop
  and the mobile viewport (draw, extend, remove, touch, generate, play); restore localStorage, reset viewport.
- [ ] **Step 5: Commit.**

### Task 6: Generator with caps

**Files:**
- Modify: `web/src/hive/core/generator.js` (`patchCaps`, `patchCandidates`, `grow` offers kind `'patch'`, `strip`,
  `needed`, `teaches`, `unused`, `uncovered` count patch cells as covered), `docs/hive-generator.md` (what was measured)
- Test: `web/src/hive/core/generator.test.ts`

**Interfaces:**
- Produces: `export function patchCaps(cells: number, otherFeatures: number, teach: boolean): { count: number, cells: number }`;
  generated levels carry `patches` only when they have some.

- [ ] **Step 1: Failing tests:** `patchCaps` gives more cells per comb cell on 50 cells than on 400, and less with 6
  other features than with 1; a teaching level (`teach: 'patch'`, 8x6, Easy) has patches and `needed(board, 'patch')`;
  over 20 seeds at 14x9 Medium with `['count','patch']`: no straight patch (all cells on one line), no overlap, patch
  count and cells within the caps, touching pairs rare (at most 1 in 5 levels); a level asked without `'patch'` has none.
- [ ] **Step 2: Run, see them fail.**
- [ ] **Step 3: Implement.** Grow a patch from a capped cell by adding random ring neighbours not in another patch,
  preferring cells off the line of the first two; reject straight results; size from 2 up to what the caps leave;
  weight it in `grow()` like a line clue, scored by unknown cells it covers; skip candidates touching another patch while
  any non-touching one exists.
- [ ] **Step 4: Run the tests; measure** (throttled) with the generator's measure tool over the sizes and tiers of the
  campaign and Endless, compare to the starting caps, adjust, write the numbers in `docs/hive-generator.md`.
  `node tools/build-daily.mjs`.
- [ ] **Step 5: Commit.**

### Task 7: Campaign chapter, help, Endless, daily

**Files:**
- Modify: `web/src/hive/core/campaign.js` (`CHAPTERS` gets `{ id: 'patch', adds: ['patch'] }` after `hole`; `STEPS.patch:
  [1, 2, 2, 3, 3]`; the challenge's `features` without `patch`), `web/src/hive/game/tutorial-scenes.js` and
  `HelpDialog.tsx`/strings (help card and animated example for `patch`), `web/src/hive/core/endless.js` (`CUSTOM` gets
  `'patch'`), `web/src/hive/core/server.js` (`THEMES` gets `{ id: 'patch', features: ['count', 'patch'] }` used only from
  `PATCH_FROM = '2027-01-04'`: `weekTheme` and the holiday pick use the old list before it), `web/src/hive/hub/HubPage.tsx`
  and `Game.tsx` where features are listed, `server/internal/daily/daily_test.go` if a pinned level changes,
  `server/internal/catalog/data/hive.json` (the new chapter's slots built)
- Test: `web/src/hive/core/campaign.test.ts`, `server.test.ts`, `endless.test.ts`, `tutorial-scenes.test.ts`

- [ ] **Step 1: Failing tests:** `campaignSlots()` has `patch-t1`, `patch-t2` and five `patch-*` slots between the last
  `hole` slot and `challenge-1`, every built key unchanged, the challenge's features without `patch`, the tail's with it;
  `weekTheme` for every week before 2027-01-04 equals the value computed by the old list (pin 30 weeks in the test
  before changing the code); a week from then on can be `patch`; the help card scene for `patch` exists.
- [ ] **Step 2: Run, see them fail.**
- [ ] **Step 3: Implement**; `node tools/build-daily.mjs`; `pnpm test:daily`.
- [ ] **Step 4: Build the new slots** (throttled, existing keys kept, never `--fresh`):
  `cmd //c "start /b /wait /belownormal /affinity 0x3 node tools/hive/build-levels.mjs"`, check the seven new levels
  open and teach patches, then commit `hive.json` complete.
- [ ] **Step 5: Commit** (code first, then `hive.json` once complete), push.

### Task 8: Three review rounds

- [ ] **Step 1:** Generate a review set (throttled): the seven chapter levels plus ~12 Endless/tail-style levels with
  patches across sizes and tiers, as files the reviewers can play through the solver tools.
- [ ] **Step 2: Round 1:** fresh Opus reviewers (as for the generator earlier) judge readability of the patches, fairness
  (no guess), difficulty against the rating, variety of shapes, nothing that looks like a line clue, cap balance on small
  and big levels. Fix every finding with a test where it is code; note findings in `docs/hive-generator.md`; commit.
- [ ] **Step 3: Round 2** on a new set after the fixes; fix; commit.
- [ ] **Step 4: Round 3** likewise; fix; commit; push.
