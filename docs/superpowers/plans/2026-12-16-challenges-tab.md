# Challenges tab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the hub's Daily tab becomes Challenges, with a Daily | Holidays switch; past holidays move from the bottom of
Daily to Holidays.

**Architecture:** `HubPage` maps both `#daily` and `#holidays` to the tab `challenges`; a new `ChallengesTab` draws the
switch (two buttons, `aria-pressed`, `navigate(..., { replace: true, scroll: false })`) and either `DailyTab` or a new
`HolidaysTab` (the holiday that is on via `HolidayLevels`, then `PastHolidays` moved out of `DailyTab.tsx`).

**Tech Stack:** SolidJS, @solidjs/router, vitest + @solidjs/testing-library.

**Spec:** `docs/superpowers/specs/2026-12-16-challenges-tab-design.md`

## Global Constraints

- Tabs in order: Levels, Challenges, Endless, Workshop. Tab name "Challenges" in English and German; icon `trophy`
  (already in `public/icons.svg`).
- `#daily` and `#holidays` both open Challenges; the switch replaces the history entry.
- The current holiday stays on top of the Levels tab too.
- The daily reminder is hidden on the Daily view only; the filters are hidden on the whole Challenges tab.
- No new changeset: the unreleased holiday changesets cover it.

## Review Focus

- A past holiday level's back link without a page it came from (opened by URL) → leads to `#holidays`, labelled
  Holidays; a current one still leads to Levels. Test in Task 1.
- `/sokoban#daily` (old links, `Game.tsx` BACK, `GamePage` redirect) → Challenges with Daily. Test in Task 1.
- No holidays at all (first days of the server) → the Holidays view shows one line, not an empty page. Test in Task 1.

---

### Task 1: Challenges tab with the Daily | Holidays switch

**Files:**
- Create: `web/src/sokoban/hub/ChallengesTab.tsx` (`ChallengesTab`, `HolidaysTab`, `PastHolidays` moved from DailyTab)
- Modify: `web/src/sokoban/hub/HubPage.tsx` (TABS, `tab()`, reminder, filters, header comment)
- Modify: `web/src/sokoban/hub/DailyTab.tsx` (drop `PastHolidays` and its imports; header comment)
- Modify: `web/src/sokoban/game/Game.tsx` (BACK.holiday for `past` levels: `/sokoban#holidays`, label `viewHolidays`)
- Modify: `web/src/sokoban/strings.ts` (EN and DE)
- Modify: `web/src/styles/hub.css` (`.view-switch`, flatter than the tabs, like the filters)
- Test: `web/src/sokoban/hub/DailyTab.test.tsx`

**Interfaces:**
- Produces strings: `tabChallenges` ('Challenges' / 'Challenges'), `viewHolidays` ('Holidays' / 'Feiertage'),
  `holidaysIntro` (one line on what holiday levels are), `holidaysNone` ('Holiday levels appear here from the first
  holiday on.' / German), `holidayArchive` becomes 'Past holidays' / 'Vergangene Feiertage'; `holidayArchiveText` goes.
  The Daily view's switch button uses `tabDaily`.
- `export function ChallengesTab(props: { view: 'daily' | 'holidays' })`.

- [ ] **Step 1: Write the failing tests** in `DailyTab.test.tsx`:
  - `'#daily opens Challenges with Daily; the switch shows the holidays and back'`: `open('#daily')`; the tab named
    'Challenges' has `aria-selected="true"`; button 'Daily' `aria-pressed="true"`; the week plan is there; click
    'Holidays' → `location.hash === '#holidays'`, no week plan, `holidaysNone` text shown (fetch serves no holidays);
    click 'Daily' → `#daily` again.
  - `'the tabs are Levels, Challenges, Endless, Workshop'`: tab names in order.
- [ ] **Step 2: Run** `pnpm exec vitest run src/sokoban/hub/DailyTab.test.tsx` — Expected: the two new tests FAIL.
- [ ] **Step 3: Implement** as in Architecture and Files; past-holiday picker and board unchanged.
- [ ] **Step 4: Run** the hub tests, `pnpm exec vitest run src/sokoban` and `pnpm typecheck` — Expected: all pass.
- [ ] **Step 5: Update** the README hub description and the holiday changeset text if they mention the Daily tab.
- [ ] **Step 6: Commit** "Sokoban: a Challenges tab with Daily and Holidays; past holidays are easy to find".
