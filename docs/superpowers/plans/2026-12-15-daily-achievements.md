# Daily Achievements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Six achievements for the Sokoban daily challenges, in a new "Daily challenges" section.

**Architecture:** A pure function works the six values out of the saved results (`best`, `assisted`, `onTime`), using
the date in each daily's id (`daily-YYYY-MM-DD`) and the date helpers of `core/dates.js`. The Sokoban achievement
source merges its result into the values it already returns.

**Tech Stack:** TypeScript, SolidJS app, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-15-daily-achievements-design.md`

## Global Constraints

- Ids, names and goals exactly as in the spec's table; `group: 'daily'`, placed after `endless` in `GROUPS`.
- A solve with a tip counts (`assisted`), as for on time.
- No server change; English and German texts.
- Work on branch `claude/inspiring-wozniak-188ic8` (PR #2); commit and push there.

## Review Focus

- An id that starts with `daily-` but holds no real date (`daily-x`, `daily-2026-02-30`): ignored, never thrown on.
- A streak or week across a month or year end (2026-12-28 … 2027-01-03): counted as consecutive days.
- `onTime` set for a day with no result in `best` or `assisted` (a partial sync): still counts as solved on time.
- A level id of another kind that contains a date (`campaign-2026-12-07`, shared levels): never counted.
- This week, not over yet: counts only when all seven days are solved, so never before Sunday.

---

### Task 1: The six daily achievements

**Files:**
- Modify: `web/src/sokoban/achievements.ts` (texts en/de, `GROUPS`, `DEFS`, new `dailyValues`, merged in `values`)
- Test: `web/src/sokoban/achievements.test.ts`

**Interfaces:**
- Produces: `export function dailyValues(s: { best: Record<string, number>; assisted: Record<string, number>; onTime: Record<string, boolean> }): Record<string, number>`
  returning the keys `sokoban.punctual`, `sokoban.daily-habit`, `sokoban.perfect-week`, `sokoban.regular`,
  `sokoban.week-complete`, `sokoban.sunday-best`.

- [ ] **Step 1: Write the failing tests** in `achievements.test.ts`:

```ts
test('the daily challenges count on time, streaks, whole weeks and Sundays', () => {
  const ids = (from: string, n: number) => Array.from({ length: n }, (_, i) => 'daily-' + addDays(from, i));
  const best: Record<string, number> = {}, onTime: Record<string, boolean> = {};
  for (const id of ids('2026-12-07', 7)) { best[id] = 10; onTime[id] = true; } // a whole week on time
  for (const id of ids('2026-12-14', 7)) best[id] = 10;                        // a whole week, caught up
  for (const id of ids('2026-12-28', 8)) onTime[id] = true;                    // over the year's end, no best (sync)
  const v = dailyValues({ best, assisted: { 'daily-2026-12-20': 9, 'campaign-2026-12-21': 3, 'daily-x': 1, 'daily-2026-02-30': 1 }, onTime });
  expect(v).toEqual({
    'sokoban.punctual': 15, 'sokoban.daily-habit': 8, 'sokoban.perfect-week': 2,
    'sokoban.regular': 22, 'sokoban.week-complete': 3, 'sokoban.sunday-best': 3,
  });
});
```

(`regular` = 14 from `best` + the 8 on-time days 2026-12-28 … 2027-01-04; the `assisted` entry 2026-12-20 is already in
the second week. The run over the year's end (8) is the longest; its week 2026-12-28 … 2027-01-03 is a perfect week.
Sundays: 2026-12-13, 2026-12-20, 2027-01-03.)

Also, in the existing test `the saved progress counts at once`, expect the six values to be 0 with no daily results.

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm exec vitest run web/src/sokoban/achievements.test.ts`
Expected: FAIL, `dailyValues` is not exported.

- [ ] **Step 3: Implement `dailyValues` and the definitions** in `achievements.ts`

Solved dates: ids of `best`, `assisted` and `onTime` (true) that match `/^daily-(\d{4}-\d{2}-\d{2})$/` and whose date
`dayNumber` accepts; on-time dates likewise from `onTime`. Longest run: sort the on-time day numbers and count the
longest run of +1 steps. Weeks: group day numbers by `mondayOf`; a week counts when all seven of its dates are in the set.
Sundays: `weekday(date) === 6`. Merge `dailyValues(s)` into `v` in `values`. Definitions and texts (`text1` where the
first goal is 1):

| id | en title / text | de title / text |
|---|---|---|
| punctual | Punctual / Solve {n} daily challenges on their own day. | Pünktlich / Löse {n} Tagesrätsel an ihrem Tag. |
| daily-habit | Daily Habit / Solve the daily challenge on its day {n} days in a row. | Tägliche Gewohnheit / Löse das Tagesrätsel {n} Tage in Folge an seinem Tag. |
| perfect-week | Perfect Week / Solve all seven daily challenges of {n} weeks on their day. (text1: … of a week …) | Perfekte Woche / Löse alle sieben Tagesrätsel von {n} Wochen an ihrem Tag. (text1: … einer Woche …) |
| regular | Regular / Solve {n} daily challenges. | Stammgast / Löse {n} Tagesrätsel. |
| week-complete | Week Complete / Solve all seven daily challenges of {n} weeks, on any day. (text1) | Woche geschafft / Löse alle sieben Tagesrätsel von {n} Wochen, an jedem Tag. (text1) |
| sunday-best | Sunday Best / Solve {n} Sunday challenges, the big room of the week. (text1: Solve a Sunday challenge, …) | Sonntagsstaat / Löse {n} Sonntagsrätsel, den großen Raum der Woche. (text1) |

Section title `g.daily`: "Daily challenges" / "Tagesrätsel". Icons from `web/public/icons.svg` (add a Lucide icon
only if none fits): punctual `clock`, daily-habit `flame`, perfect-week `calendar-days`, regular `calendar-days` or
another, week-complete `badge-check`, sunday-best `crown` or another that exists.

- [ ] **Step 4: Run the tests and typecheck**

Run: `pnpm exec vitest run web/src/sokoban web/src/achievements` and `pnpm typecheck`
Expected: all pass.

- [ ] **Step 5: Check the section in the browser** (`/achievements#sokoban?test`): six cards under "Daily challenges".

- [ ] **Step 6: Commit and push** (the daily changeset already covers it, the feature is unreleased):

```bash
git add web/src/sokoban/achievements.ts web/src/sokoban/achievements.test.ts docs/superpowers
git commit -m "Sokoban: achievements for the daily challenges"
git push
```
