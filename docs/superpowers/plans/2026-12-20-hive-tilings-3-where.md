# Hive tilings, plan 3 of 5: campaign, Endless, dailies, holidays and help

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Octagon and block levels appear where the spec puts them: sprinkled through the campaign after an intro level
each, in Endless with a toggle per tiling, as weekly daily themes and in holiday levels, each with a help card.

**Architecture:** Every place that makes a level picks a tiling and maps its hexagon size through `sizeFor` before
calling `generate`. The campaign marks slots with `tiling` (new slot keys, so only those levels are made anew); Endless
draws a tiling per level among those switched on; `core/server.js` gains two tiling themes from a start date and a 20 %
holiday chance from the same date. The help dialog gets one card per tiling, shown the first time a level of it opens.

**Tech Stack:** plain JS core, SolidJS hub (TSX), Vitest, the Go daily test.

**Spec:** `docs/superpowers/specs/2026-12-20-hive-tilings-design.md` (Where the tilings appear; Level format: sizes).
Builds on plan 2 (`generate({ tiling })`, `sizeFor` in `core/sizes.js`).

## Global Constraints

- Hexagon levels stay as they are: no existing campaign slot other than those turned into tiling slots changes; daily and
  holiday levels before `TILING_FROM` (`'2027-01-18'`, a Monday after `PATCH_FROM`) are the same; Endless with only
  hexagons on draws exactly what it drew.
- Campaign: octagons enter after the `together` chapter, blocks after the `hidden` chapter, each with one intro slot
  (tier 1, `['count']`, on its own). After an intro, about 10 % of the later non-teaching slots are that tiling, 20 %
  once both are in; never two tiling slots in a row; never a chapter's teaching levels.
- Endless: toggles for hexagons, octagons and blocks in the custom dialog and on the Endless page; at least one stays
  on; weights 80 / 10 / 10 among those on; saved with the other Endless choices; default all on.
- Dailies: themes `octagons` and `blocks`; one week in five a tiling week from `TILING_FROM`; gap rule unchanged; a
  tiling week's days use all clues with one or two dropped per day in a fixed pattern. Holidays: 10 % octagons, 10 %
  blocks per level from `TILING_FROM`, by a hash of the level's plan id.
- New buttons follow the sound rules (`data-sfx="toggle"` on checkbox-like toggles, AGENTS.md); strings in English and
  German.
- After changing `core/`: `node tools/build-daily.mjs`, `pnpm test:daily`, `cd server && go test ./internal/daily/`;
  campaign levels: `node tools/hive/build-levels.mjs` (never `--fresh`).
- Checks: `pnpm typecheck`, `pnpm exec vitest run web/src/hive`; never the full `pnpm check`. Commit after each task,
  push between tasks.
- Not here: the editor and the workshop (thumbnails, shared levels: plan 4), Go validation and storage of `tiling`
  (plan 5), difficulty tuning (after plan 5).

## Review Focus

1. A player's campaign progress on a hexagon level keeps its stars: only tiling slots get new keys and ids -
   Task 2 test (every old level id still in `hive.json` except those whose slot became a tiling slot).
2. An Endless save from before this plan (no `tilings`) loads with all three on and generates - Task 3 test.
3. Switching off the last tiling is refused (the toggle stays on) - Task 4 test.
4. The week before `TILING_FROM` and every holiday level before it are byte-identical - Task 5 tests (the pinned
   weeks in `server.test.ts`, the Go daily test).
5. The first octagon level of a new player shows the octagon card once, not again on the next one - Task 6 test.

---

### Task 1: Campaign slots with tilings

**Files:** Modify `web/src/hive/core/campaign.js`; Test `web/src/hive/core/campaign.test.ts` (add)

**Interfaces:**
- Produces: slots from `campaignSlots(tail)` may carry `tiling: 'oct' | 'blocks'`; their `w`, `h` stay the hexagon
  size (callers map through `sizeFor`). Intro slots: key `oct-intro` right after the `together` chapter's last slot,
  `blocks-intro` after `hidden`'s, `chapter` of the chapter before, tier 1, `['count']`. Later slots: counting the
  non-teaching slots after the intro from 0, octagons where `k % 10 === 4`, blocks (counted from its intro) where
  `k % 10 === 9`; such a slot's key gets the suffix `-oct` / `-blocks` (a new key: build-levels makes it anew).
  Features and tier stay the slot's.
- [ ] **Step 1: Failing tests:** intro positions; every tiling slot is non-teaching; no two tiling slots in a row; with
  `campaignSlots(646)` the share of tiling slots after the blocks intro is 0.17-0.23, after the octagon intro and
  before the blocks intro 0.07-0.13; hexagon slots' keys equal today's keys (compare with a copy of today's list made in
  the test from the old rule: every key without a suffix still exists, in the same order).
- [ ] **Step 2: Implement; tests pass; commit** `Hive: campaign slots for octagons and blocks`.

### Task 2: Building the campaign's tiling levels

**Files:** Modify `tools/hive/build-levels.mjs` (`make`: `generate({ ..., ...sizeFor(slot.tiling, slot.w, slot.h), tiling: slot.tiling })`),
`server/internal/catalog/data/hive.json` (built); Test `web/src/hive/levels.test.ts` (create if missing, else add)

- [ ] **Step 1: Failing test:** every level of `hive.json` whose slot has a tiling has that `tiling` and passes
  `levelErrors` and the solver; the intro levels have tier 1 and only counts.
- [ ] **Step 2: Implement and run** `node tools/hive/build-levels.mjs` (no `--fresh`). Expected: only the tiling slots
  are made; the run prints them. Check with `git diff --stat` that no other level line changed (a script compares the
  old and new files by slot).
- [ ] **Step 3: Tests pass** (`pnpm exec vitest run web/src/hive`), commit `Hive: octagon and block levels in the
  campaign`.

### Task 3: Endless draws a tiling

**Files:** Modify `web/src/hive/core/endless.js`, `web/src/hive/workers/endless-worker.js`,
`web/src/hive/state/endless.ts`; Tests `endless.test.ts` (core and state, add)

**Interfaces:**
- Produces: `TILINGS = ['hex', 'oct', 'blocks']`, `pickTiling(rng, on)` (weights 80/10/10 among `on`, no rng drawn when
  only one is on), `makeEndless({ tier, features, seed, timeMs, tilings = ['hex'] })` → the level (with `tiling` when not
  hex) on `sizeFor(tiling, w, h)`; settings carry `tilings: string[]` (both shapes); the state stores it (`read()`
  fills `['hex', 'oct', 'blocks']` when missing), `endless.tilings()` / `endless.setTilings(list)` (refuses an empty
  list).
- [ ] **Step 1: Failing tests:** `pickTiling` shares over 2000 draws within ±3 points; `makeEndless` with `['hex']`
  equals today's output for 5 seeds (compare with a call made without `tilings`); with `['blocks']` every level is
  blocks; an old save without `tilings` reads with all three; `setTilings([])` keeps the list.
- [ ] **Step 2: Implement; pass; commit** `Hive: Endless draws octagon and block levels`.

### Task 4: Tiling toggles in Endless

**Files:** Modify `web/src/hive/hub/EndlessTab.tsx`, `web/src/hive/hub/CustomDialog.tsx`, `web/src/hive/strings.ts`
(en, de: `setTilings` "Cells" / "Zellen", `tiling.hex` "Hexagons" / "Sechsecke", `tiling.oct` "Octagons" / "Achtecke",
`tiling.blocks` "Blocks" / "Blöcke"); Test `web/src/hive/hub/tilings.test.tsx` (or the hub's existing test file)

- One `TilingToggles` component (`seg multi`, `role="checkbox"`, `data-sfx="toggle"`), used on the page under the
  difficulty range and in the dialog under the clues; the last one on cannot be switched off.
- [ ] **Step 1: Failing test:** clicking a toggle calls the setter with the new list; clicking the last one on does
  nothing. **Step 2:** implement; typecheck; pass. **Step 3:** browser check of both places; commit
  `Hive: choose the tilings in Endless`.

### Task 5: Daily themes and holidays

**Files:** Modify `web/src/hive/core/server.js`, `web/src/hive/hub/ChallengesTab.tsx`, `web/src/hive/strings.ts`
(`theme.octagons`, `theme.blocks`, `weekTiling`: "Cells of the week: {theme}" / "Zellen der Woche: {theme}"),
`server/internal/daily/hive.js` (built); Tests `web/src/hive/core/server.test.ts` (add), Go daily test (unchanged)

**Interfaces:**
- `TILING_FROM = '2027-01-18'`; `THEMES` gains `{ id: 'octagons', tiling: 'oct', features: ALL_BUT_PATCH... }` and
  `blocks` (features: every clue incl. patch); `weekTheme`: from `TILING_FROM`, when `hash('hive-tiling-' + i) % 5 === 0`
  the week draws among the tiling themes not in the gap, else among the clue themes not in the gap (before it as now).
  A tiling week's day drops `TILING_DROP[day]` (`[['patch', 'hole'], ['lineRun'], ['radius'], ['hidden'], ['together'],
  ['apart'], []]`). `generateHiveDaily` and `generateHiveHoliday` pass `tiling` and `sizeFor`; holidays from
  `TILING_FROM`: `hash('hive-tiling-' + plan.id) % 10` 0 → octagons, 1 → blocks.
- [ ] **Step 1: Failing tests:** weeks before `TILING_FROM` unchanged (the pinned weeks); over 500 weeks after it 16-24 %
  tiling weeks, both kinds, the gap rule holds; a tiling day's level has the tiling and lacks its dropped clues; holiday
  levels from `TILING_FROM` are about 20 % tilings over 200 plans and the 2026 Christmas level is unchanged.
- [ ] **Step 2: Implement; the Challenges tab says "Cells of the week: Octagons" for a tiling week.**
- [ ] **Step 3:** `node tools/build-daily.mjs`, `pnpm test:daily`, Go daily test; commit
  `Hive: octagon and block weeks in the dailies, and in holidays`.

### Task 6: A help card per tiling

**Files:** Modify `web/src/hive/game/tutorial-scenes.js` (scenes `oct` and `blocks`: tiny boards that show what counts
as a neighbour; `sceneLevel` keeps `tiling` and `blocks`; `CARDS.oct`, `CARDS.blocks`), `web/src/hive/game/Game.tsx`
(`featuresOn` puts the level's tiling first), `web/src/hive/strings.ts` (`feat.oct.title` "Octagons", `feat.blocks.title`
"Blocks", `scene.oct` "Octagons have squares between them: an octagon's number counts the octagons and squares around
it, a square's the four octagons it touches. Lines also run along rows.", `scene.blocks` "A block counts every cell that
touches it, by an edge or a corner (the diamonds show corners). Lines run along rows and columns; a block counts once on
every line through it.", German too); Test `web/src/hive/game/tutorial-scenes.test.ts` (add)

- [ ] **Step 1: Failing tests:** the scenes parse with their tiling and are solvable; `featuresOn` of an octagon level
  starts with `'oct'`; marking `'oct'` seen hides the card next time (state test).
- [ ] **Step 2: Implement; pass; commit** `Hive: a help card for each tiling`.

### Task 7: Play it

- [ ] Browser (dev server): the campaign's octagon intro shows its card once; an Endless level with only blocks on;
  the Challenges tab of a tiling week (a date passed in a test page or by the dev clock if there is one, else skip with a
  note). Restore localStorage after. Screenshots; commit any fix with its test; push.
