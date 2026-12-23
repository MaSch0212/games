# The new look, step 3: Home and the games' overviews

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The home page and the overviews of Crates, Bubbles and Hive (Levels, Challenges, Endless, Workshop) in the new look, from one set of
shared parts, with Endless' Options, Zen in its new place and the egg hunt gone.

**Architecture:** `web/src/shared/hub/` holds one overview. Each game describes itself once in `web/src/<game>/ui.tsx` (a `HubGame`); its `HubPage`
is `<Hub game={…} />` plus views only it has (Rush, Zen, Legacy). The state modules stay; the Endless stores get their Options, the server one
more endpoint.

**Tech Stack:** SolidJS 1.9, `@solidjs/router`, vitest, Go.

**Spec:** `docs/superpowers/specs/2026-12-23-ui-rework-design.md` and `…-screens.md` (Home to Overview: Hive; Loading, errors, empty lists; Holidays;
Light look). Boards named there; `docs/ui-style.md` holds the rules.

## Global Constraints

- Shared parts never ask which game it is. No hex colours, no width media queries in `hub/`; only `ui-` classes; `layout()` decides.
- Two columns on phone-side, tablet-side and desktop; one on phone and tablet.
- No shadow or outline cut off (`cutOff()` with every look); buttons at least 44 px; en and de; reduced motion.
- A filter, a tab and a view stay in the address as today: `#daily`, `#holidays`, `#rush`, `#endless`, `#zen`, `#legacy`, `#workshop`, `?filter=`.
- Old links work: `#zen` opens Endless with the switch on Zen.
- "New level" must not change by itself for anyone (design, Endless and its Options).
- Daily, holiday and shipped levels do not change: same seeds give the same levels as before.
- Players without a username are in no list and no count.
- The work happens on the branch `ui-rework`; independent tasks go to sub-agents in their own worktrees at the same time (the owner's wish). Every task
  writes its tests, but nobody runs them before a commit: they run once, all together, in Task 12. Then `main` is fast-forwarded (no merge commit).
- After each screen is on the branch, a sub-agent compares it with its approved boards (layouts, dark and light, de) and reports what differs; it is
  fixed before the plan ends, without asking the owner (the owner's wish).
- Every task: a look in the browser, a changeset where players notice, one commit or more.

## Review Focus

1. An Endless store from before (Play custom chosen, a range set, 1500 levels) opens with the same levels, the same range and Surprise me.
2. Midnight passes, or the clock is wrong, with Challenges open: no wrong "today", no lost streak, nothing locked for good.
3. Offline or signed out on every tab: what is kept is playable, and each place says what is missing.
4. Coming back from a level: same tab, view, filter, week, holiday and scroll place; a filter without matches can be left.
5. A brand-new player: every tab without a level done, no username, no own level, no holiday.

## Files

| File in `web/src/shared/hub/` | Holds |
|---|---|
| `game.ts` | `HubGame` and its parts, `Result` |
| `Hub.tsx` | the page: tabs, More, testing note, messages, help, scroll place |
| `LevelCard.tsx` | the large card with a level's picture (next up, today's, Rush, Zen, a holiday) |
| `LevelTile.tsx`, `LevelList.tsx` | a tile; the list with its filter, count, jump button and Pim |
| `Levels.tsx` | the Levels tab |
| `Daily.tsx`, `Players.tsx`, `WeekPicker.tsx` | today's card, today's players, the week |
| `Holidays.tsx` | holiday card, list and board |
| `Endless.tsx`, `Options.tsx`, `options.ts` | Endless and its Options |
| `Workshop.tsx`, `ShelfCard.tsx`, `workshop-filter.ts` | own and shared levels |

---

### Task 1: The server: today's players

**Files:** `server/internal/leaderboard/players.go`, `players_test.go`; route in `server/internal/auth/handlers.go`; `docs/game-frame.md`.

**Produces:** `GET /api/daily/{date}/players` (Crates), `GET /api/<game>/daily/{date}/players`:
`{ date, solved, count, entries: Player[], me: Player | null }`, `Player = DailyResult & { days, waiting? }`. `count` is all listed, `solved` those who
solved it. `func Players(ctx, d, g, date, me, now) (DailyPlayers, error)`.

- [ ] Tests: solvers by result, the same result by days in a row, more first; then the waiting (a streak up to the day before, today's not
  solved), more days first, `waiting: true`, no rank; no one without a username; `me` also when further down than the list; a day solved late
  breaks the row; today unsolved does not; an unknown date answers 404.
- [ ] Build on `Results`; days counted as `streak` in `web/src/crates/state/daily.ts`. Run `go test ./internal/leaderboard ./internal/auth`. Commit.

### Task 2: Endless: what the generators can leave out

**Files:** `web/src/crates/core/endless-gen.js`, `web/src/bubbles/core/endless-gen.js`, `web/src/hive/core/endless.js`, their workers and tests; bundles.

**Produces:** in all three an optional `allow: string[]` (Surprise me: the random mix draws only from it; missing: as today, draw for draw) and
`pick: string[]` (Only my pick: nothing but these, at least one where the tier allows, `[]`: plain).

- [ ] Tests per game: the same seed without the new fields gives the level it gave before (fixed examples recorded first); `allow` never lets
  another feature in, over 40 seeds; `pick` holds only picked ones and at least one; Hive's Extreme uses all clues.
- [ ] `node tools/build-daily.mjs`, `pnpm test:daily`, `pnpm test:solver`, `go test ./internal/daily`; `node tools/bubbles/measure.mjs` before and after (no
  change without the fields). Findings into the generators' documents. Commit.

### Task 3: Endless: the stores

**Files:** `web/src/shared/hub/options.ts` + test; `web/src/{crates,bubbles,hive}/state/endless.ts` + tests; `web/src/shared/DifficultyRange.tsx` (`rangeOf(x, top = 5)`).

**Produces:** `type EndlessOptions = { mode: 'mix' | 'pick'; off: string[]; pick: string[]; size?: [number, number]; tilings?: string[] }`,
`optionsOf(x: unknown, all: string[], start: EndlessOptions): EndlessOptions`, `changed(o, start): boolean`; stores: `options()`, `setOptions(o)`, `start`,
`random()` made from range and options; `nextFor()` is `random()`.

- [ ] Tests: an old store with Play custom: mode `mix`, nothing off, `pick` = its features, range kept, size at the start; broken values fall back;
  size drawn within the range and by the tier, else the nearest; Crates' start is Small to Large (Extra large never came by itself).
- [ ] Hive: the range reaches 6 (Extreme) only when pulled there; tilings move from the page into the options. Commit.

### Task 4: The overview and its Levels tab, Crates

**Files:** `game.ts`, `Hub.tsx`, `LevelCard.tsx`, `LevelTile.tsx`, `LevelList.tsx`, `Levels.tsx` with css and tests; `web/src/crates/ui.tsx`, `crates/hub/HubPage.tsx`;
`crates/hub/scroll.ts` → `shared/hub/scroll.ts` (by path).

**Produces:**

```ts
type Result = { stars: number; tip?: boolean; first?: boolean; second?: boolean; text?: string };
type HubGame<L> = {
  id: string; title: string; mark?: string; path: string; badges: { first: string; second: string; notSecond: string; goSecond: string };
  done(l: L): boolean; result(l: L): Result | null; tier(l: L): { tier: number; name: string; mark?: 'extreme' | 'unfair' }; inPlay?(l: L): boolean;
  picture(l: L, w: number, h: number): JSX.Element; missing(goal: NextGoal, l: L): boolean;
  levels: { list(): L[]; state(): ListState; retry(): void; playable(i: number): boolean; next(): number; lesson?(l: L): boolean; intro?: { until: number; text: string } };
  daily: …; holidays: …; endless: …; workshop: …;  // Tasks 6 to 9
  help(close: () => void): JSX.Element;
};
```

Boards: Hub, Hub-More, Hub-Side, Hub-Desktop, Hub-Scrolled, Hub-Levels-Tablet(-Side).

- [ ] Tests: next up and its goals; the filter and "59 of 710"; the jump button shows only while the next level is out of view, with its arrow, and
  scrolls there; a locked tile says so; the names of stars and badges for screen readers; on wide layouts the list opens at the next level;
  the tab's dot while today's waits; `scroll.ts` for every game.
- [ ] Build; look in five layouts, light, German, Christmas; commit.

### Task 5: Levels, Bubbles and Hive

`web/src/{bubbles,hive}/ui.tsx`, their `HubPage.tsx`. In play and Resume with the comb as it was left, dashed tile, lessons' corner, "All clues taught",
silver stars with the bulb, Swift. Tests of today's hubs move over.

### Task 6: Challenges: daily

`Daily.tsx`, `Players.tsx`, `WeekPicker.tsx`; per game the look of a day (`crates/hub/CrateDay.tsx`, `bubbles/hub/BubbleDay.tsx`, `hive/hub/CombDay.tsx`) and the week's theme.

`daily: { today(): L | null; state(): ListState; refresh(): void; weeks(): Week<L>[]; streak(): number; href(l: L): string; onTime(l: L): boolean; theme(w): JSX.Element; Week: Component<{ week; today; … }>; players: string }`

- [ ] Tests: the order as the server sends it, my row in place or below, waiting or not; signed out, no username, offline; "All 23"; the week picker (older,
  newer, the list with n of 7); back from a level the same week; a day locked, missed, late; the state cards' words (screens document); the date turning at
  midnight. Look; commit.

### Task 7: Challenges: holidays

`Holidays.tsx`: the holiday's card on Levels, list and board (`HolidayBoard` stays); the year's review as the same card. The egg hunt goes
(`crates/state/eggs.ts`, strings, renderer and game parts, README).

- [ ] Tests: list on the left on wide layouts, the one that is on first; past ones below on a phone; "No holiday yet"; no trace of the hunt
  (`git grep -i egghunt`), Easter's levels stay. Look at Christmas, Easter, Halloween (`?holiday=`); commit.

### Task 8: Endless and its Options

`Endless.tsx`, `Options.tsx`; per game its features with pictures and names, sizes, cells. Play custom's dialogs stay only for the editors until step 5.

- [ ] Tests: Save and Reset, closing changes nothing, each way keeps its choice, All and None, the count "17 of 20 may come", gold edge, dot and the line that says
  what is set; nothing on in "Surprise me" makes plain levels; Hive's hint at Extreme; the last tiling cannot go off. Look; commit.

### Task 9: Workshop

`Workshop.tsx`, `ShelfCard.tsx`, `workshop-filter.ts`: `{ text, tiers: number[], result: 'all' | 'unsolved' | 'stars' | 'first' | 'second', order: 'new' | 'easy' | 'hard' }`, kept for
the visit. Share from the menu uses the editors' dialog until step 5.

- [ ] Tests: opens on My levels, without any on Other players; drafts and shared apart, empty groups left out; the menu's entries by state; Delete asks
  (`ask`); search by name and player; the filter's count before closing, its line and Reset; empty states. Look; commit.

### Task 10: Rush, Zen and its move; Hive's Legacy

`bubbles/hub/Rush.tsx`, `Zen.tsx`, `ZenMoved.tsx`; `hive/hub/Legacy.tsx`.

- [ ] Tests: `#zen` leads to the switch; the hint comes for players with points or a board only, once, and never again after Go to Zen, Got it or finding it;
  Legacy's three collections, filter with numbers, months and holidays as headings, Extreme and Unfair signs. Look; commit.

### Task 11: Home

`web/src/home/HomePage.tsx`, `GameCard.tsx`, `TodayStrip.tsx`, `Messages.tsx`; per game `web/src/<game>/home.ts`, loaded on its own:
`{ next(): { href; text } | null; done: number; total: number; today(): 'open' | 'solved' | 'none'; todayHref: string }`. Covers in light.

- [ ] Tests: the strip's ticks and "!", Pim's mood; continue goes to the next level, the card to the overview; the five messages one at a time in their order,
  closed for good or for the visit; one that comes late waits; no dialog at the start. Look; commit.

### Task 12: The round at the end

- [ ] Today's actions of the old pages, each found again. Old hub and home styles and strings go. `docs/game-frame.md`, README, guide.
- [ ] `pnpm typecheck`, all web tests, `pnpm test:go`, `pnpm test:solver`, `pnpm test:daily`, `pnpm test:release`, `pnpm build`; five layouts, both themes, both languages,
  holidays, reduced motion, offline, a new player.
