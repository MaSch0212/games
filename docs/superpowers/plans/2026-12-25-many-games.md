# Room for many games: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home, Leaderboard, Achievements and Statistics work with five games and with tens of them, with favorites, hidden games and new pictures.

**Architecture:** One store holds a player's favorites and hidden games and syncs them with the account; the server decides which edit counts. One shared `GamePicker` takes the place of the tabs per game in three views. Home is built anew from small parts, with its choices (what comes next, what to carry on with) in pure functions.

**Tech Stack:** SolidJS 1.9, TypeScript, Vite, Vitest with jsdom; Go with SQLite; SVG and Playwright scripts for the pictures.

**Spec:** `docs/superpowers/specs/2026-12-25-many-games-design.md`. Read it with this plan; it says why and holds the details of each screen.

## Global Constraints

- Work on the branch `many-games`, cut from `main`. Commit after every task, by path. Linear history: rebase, never merge.
- **The owner's rule for such plans goes before the usual order:** write each test with its code, but run tests only in Task 12, all at once. Nothing is pushed or released before that.
- Commits end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- `docs/ui-style.md` holds for all that is seen: colours only from `tokens.css`, taps at least 44 px, text at least 14 px (names under icons 13), one gold button per screen, no rule of its own for light, no `@media (max-width)`, nothing cut off, reduced motion.
- Every text in English and German; the spec's "Words" are used as they stand there.
- Every new button is heard: `sfx` where it opens, closes or toggles (`docs/audio.md`).
- No new dependency. No component asks which game it is in.
- Hidden games are left out on Home only. In pickers and on the shelf they come last.
- Limits: search from 9 games on; 5 bars, and all of them with up to 6 games played; shelf 12, on phones 9; one bar for today from 31 games on; Home settles after 2000 ms at most.
- Crates' former name stays out of text, code and data.

## Review Focus

1. **An edit made while a sync is on its way** must survive the answer (Task 2).
2. **Someone else signs in on the same device**: the first player's favorites reach neither the second player's screen nor their account (Tasks 1 and 2).
3. **A saved list or an address names a game that does not exist** (a newer app, a typo): it is ignored, the page opens, and the id is not lost from the list (Tasks 2, 4, 5 and 6).
4. **One game's part never answers**: Home still settles after two seconds and all other games work (Task 8).
5. **All games are hidden, or a filter leaves nothing**: Home says so and offers the way back instead of an empty page (Task 9).

## Files

| File | What it does |
|---|---|
| `server/internal/db/migrations/0020_my_games.sql`, `server/internal/accounts/mygames.go` | the lists of an account |
| `web/src/shared/my-games.ts` | the lists on the device, their syncing, the order of the games |
| `web/src/shared/games.ts` | `games.json`: its type, loading it, a game's title and pictures (three pages have a copy of this today) |
| `web/src/shared/last-played.ts` | when each game was last played |
| `web/src/shared/ui/GamePicker.tsx`, `game-picker.css` | the picker |
| `web/src/achievements/Shelf.tsx` | the ring tiles |
| `web/src/home/pick.ts` | pure: today's numbers, what comes next, Carry on |
| `web/src/home/CarryOn.tsx`, `Today.tsx`, `Games.tsx`, `EditGames.tsx`, `GameArt.tsx` | the parts of Home |
| `web/public/game-icons/<id>.svg`, `web/public/covers/<id>.webp`, `<id>-light.webp` | the pictures |

`web/src/home/TodayStrip.tsx` and `GameCard.tsx` go, with their tests.

## Who can work at the same time

Tasks 1, 2, 7 and 10 can start at once (2 needs only the answer's format from 1). Task 3 follows 2; 4, 5 and 6 follow 3, side by side. Task 8 follows 2, 3 (`games.ts`) and 7; 9 follows 8. Task 11 after all of them, 12 last. Two tasks that touch the same file do not run at once: 3 owns `PageFrame.tsx` and `AppPage.tsx`, 5 and 6 own their folders.

---

### Task 1: The account's lists on the server

**Files:**
- Create: `server/internal/db/migrations/0020_my_games.sql`, `server/internal/accounts/mygames.go`, `server/internal/accounts/mygames_test.go`
- Modify: `server/internal/accounts/accounts.go` (`merge`), `accounts_test.go` (add `my_games` to the tables of `TestDeleteRemovesEverything`), `server/internal/auth/handlers.go`, `server/internal/auth/auth_test.go`

**Interfaces:**
- Produces: `GET` and `POST /api/account/games`, both answering `{"favorites": string[], "hidden": string[], "at": number, "owner": string}`. `at` is the time of the edit in ms, 0 when nothing was ever edited. `owner` is a random key of this account's row; the device sends back the one it got, `""` for lists that belong to nobody yet.
- Go: `type MyGames struct { Favorites []string; Hidden []string; At int64; Owner string }` with these JSON names; `func LoadMyGames(ctx, d *sql.DB, user int64) (MyGames, error)`; `func SyncMyGames(ctx, d *sql.DB, user int64, m MyGames) (MyGames, error)`; `var ErrMyGamesInvalid`.

- [ ] **Step 1: Migration**

```sql
-- The games a player put first and those they hid. The later edit counts as a whole, so nothing removed comes back.
CREATE TABLE my_games (
  user_id   INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  owner     TEXT NOT NULL,              -- random; tells a device whether its lists are this account's
  favorites TEXT NOT NULL DEFAULT '[]', -- JSON, in the order they were chosen
  hidden    TEXT NOT NULL DEFAULT '[]',
  edited_at INTEGER NOT NULL DEFAULT 0  -- ms
);
```

- [ ] **Step 2: Tests in `mygames_test.go`**, with the helpers of `accounts_test.go`:
  - `TestMyGamesTheLaterEditWins`: sync `{[hive], [], 100, ""}`, then `{[crates], [bubbles], 200, owner}`, then `{[], [], 150, owner}`; the last answer is `[crates]`, `[bubbles]`, 200.
  - `TestMyGamesOfAnotherAccountAreNotTaken`: with the owner of user 1, `{[hive], [], 900, owner1}` synced as user 2 answers empty lists, `at` 0 and another owner; user 2's row stays empty.
  - `TestMyGamesNeverEdited`: `{[], [], 0, ""}` after an edit at 100 answers that edit.
  - `TestMyGamesInTheFuture`: `at` one day ahead is stored as now (within a second).
  - `TestMyGamesInvalid`: 201 ids in a list, or an id of 41 characters or an empty one, give `ErrMyGamesInvalid`. Ids the server does not know are kept; one twice in a list is kept once.
  - `TestMergingKeepsTheLaterGames`: after linking two accounts, the row with the higher `edited_at` is there, whichever account it came from.

- [ ] **Step 3: `mygames.go`.** `SyncMyGames` works in one transaction: make the row if missing (`owner` = `Token()`), and take the device's lists only if `m.At > edited_at` and `m.Owner` is `""` or the row's. `LoadMyGames` makes the row too, so there is always an owner. Lists are never `null` in the answer.

- [ ] **Step 4: `merge`.** Before the users row is deleted: if `from` has a row and `into` has none or an older one, `into` gets `from`'s row, its `owner` with it. Otherwise `from`'s goes with the user.

- [ ] **Step 5: Handlers** `getMyGames` and `syncMyGames`, wrapped in `s.signedIn`, as `getAchievements` and `syncAchievements` are; `ErrMyGamesInvalid` is a 400. `TestMyGames` in `auth_test.go`: 401 signed out; `POST` then `GET` give the same lists; a body that is not JSON is a 400.

- [ ] **Step 6: Commit** `feat(server): favorites and hidden games of an account`

### Task 2: My games on the device

**Files:**
- Create: `web/src/shared/my-games.ts`, `web/src/shared/my-games.test.ts`
- Modify: `web/src/main.tsx` (`watchMyGames()` after `watchScores()`), `web/src/shared/tabs.test.ts`

**Interfaces:**
- Consumes: Task 1's endpoint; `openShelf` (`tabs.ts`), `signedIn`, `signedOutElsewhere`, `refreshAccount` (`account.ts`).
- Produces:

```ts
export type Lists = { favorites: string[]; hidden: string[]; at: number; owner: string };
export type Arranged<T> = { favorites: T[]; more: T[]; hidden: T[] };
/** Favorites in the order they were starred, the rest and the hidden as in `games`; unknown ids are left out. A hidden favorite is among the hidden. */
export function arrange<T extends { id: string }>(games: T[], lists: Pick<Lists, 'favorites' | 'hidden'>): Arranged<T>;
export function createMyGames(storage?: Storage): {
  lists(): Lists;                       // reactive
  edited(): boolean;                    // at > 0
  isFavorite(id: string): boolean; isHidden(id: string): boolean;
  toggleFavorite(id: string): void; toggleHidden(id: string): void;
  /** Takes the server's answer to `sent`. */
  absorb(sent: Lists, answer: Lists): void;
  onChange(f: () => void): void;        // after edits made here
};
export const myGames: ReturnType<typeof createMyGames>;
export function watchMyGames(): void;
```

- [ ] **Step 1: Tests.** Key `games.my-games`.
  - `arrange`: with games a to e, favorites `[d, b, x]`, hidden `[b, e]`: `favorites` is `[d]`, `more` is `[a, c]`, `hidden` is `[b, e]`.
  - Starring a, b, then a off and on: `[b, a]`. Hiding a favorite and showing it again leaves `favorites` as it was.
  - An unknown id in the stored lists is still there after an edit.
  - `absorb` replaces lists, `at` and `owner`.
  - `absorb` when an edit came after `sent` (`lists().at !== sent.at`): the lists stay and get the answer's `owner`; if `sent.owner` was not `""` and is not the answer's, the answer replaces them all the same.
  - Two edits within one millisecond, or with a clock set back: `at` still grows (`Math.max(Date.now(), at + 1)`).
  - Broken or partial JSON in the storage reads as empty lists.
  - Syncing, with `fetch` stubbed: nothing is asked signed out; after an edit one `POST` with all four fields goes out after the delay; offline keeps the lists, and `online` sends again; an answer that is not of the expected shape changes nothing.
  - In `tabs.test.ts`: a favorite in tab one, then one in tab two: both are there.

- [ ] **Step 2: The store.** What another tab stored replaces the data in memory: `takeIn` takes it as it is, and `catchUp()` runs before each edit.

- [ ] **Step 3: Syncing.** `createSync` does not fit, because it takes no copy of what was sent, so write a small one after `web/src/achievements/sync.ts` (delay 1500 ms, one at a time, once more if something changed meanwhile, 401 as in `shared/sync.ts`). `watchMyGames` syncs at sign-in, after edits, on `online` and on `visibilitychange`. It does not touch the sync state shown in the settings.

- [ ] **Step 4: Commit** `feat: favorites and hidden games, kept on the device and with the account`

### Task 3: The picker, and its place in a page

**Files:**
- Create: `web/src/shared/games.ts`, `web/src/shared/games.test.ts`, `web/src/shared/ui/GamePicker.tsx`, `game-picker.css`, `GamePicker.test.tsx`
- Modify: `web/src/shared/page/PageFrame.tsx`, `page-frame.css`, `AppPage.tsx`, `PageFrame.test.tsx`, `web/src/shared/dev/UiPage.tsx`, `docs/ui-style.md`

**Interfaces:**
- Consumes: `arrange`, `myGames` (Task 2); `Menu`, `Drawer`, `TextField`, `Button`, `stepTo`, `layout()`.
- Produces:

```ts
// games.ts
export type Game = { /* as in home/GameCard.tsx today, and: */ picture?: string };
export async function fetchGames(): Promise<Game[]>;   // rejects when there is no list (Home)
export async function loadGames(): Promise<Game[]>;    // [] instead (the other pages)
export const gameTitle: (g: Pick<Game, 'title' | 'i18n'>) => string;
/** Finds by title: without regard to case and accents, anywhere in it; '' finds all. */
export function searchGames<T extends { name: string }>(list: T[], text: string): T[];

// GamePicker.tsx
export type PickGame = { id: string; name: string; icon: string; value?: string; /** the value in words */ says?: string };
export function GamePicker(props: {
  label: string; all: PickGame; games: PickGame[]; value: string; onChange: (id: string) => void;
  open?: boolean; onOpen?: (open: boolean) => void;   // only where something else opens it too (Statistics)
}): JSX.Element;

// PageFrame and AppPage
picker?: JSX.Element   // in the place of the tabs; `tabs`, `tab` and `onTab` become optional in AppPage
```

- [ ] **Step 1: `GamePicker.test.tsx`**
  - The button says `Overall`; a tap opens a dialog named by `label`; choosing Hive calls `onChange('hive')`, closes it, and the focus is on the button.
  - With 8 games there is no search field, with 9 there is one; typing `hi` leaves Hive; nothing found says "No game with this name" / "Kein Spiel mit diesem Namen".
  - Favorites `[hive]`: headings "Favorites" and "More games", Hive first. Without favorites: no heading. A hidden game is the last one.
  - The open entry has `aria-current="true"`. Arrow down goes from one entry to the next, across the groups; Escape closes.
  - 24 games: all are there, none is drawn twice.
  - `value` with an id that is not among the games: the button shows `all`.

- [ ] **Step 2: Build it.** `Menu` with `role="dialog"`, 380 px wide, on `tablet-side` and `desktop`, otherwise a `Drawer`. The list scrolls, the search stays on top. An entry is a `Button` with the icon in `--ui-game-<id>`, the name and the value; `says` goes into its accessible name. On a phone the search is not focused when it opens, so no keyboard covers the list. The button has `sfx="open"`.

- [ ] **Step 3: `PageFrame`.** `picker` stands in a `<div class="ui-picks" data-place=…>` with the places of the tabs, but on `phone-side` in the bar (`"bar"`), so there is no rail. `ui-page-tabbed` is set for `"bottom"` only. The bottom bar holds one or two buttons side by side, sharing its width. Names too long for it get smaller (`FitLine`). Test: with `picker` there is no `tablist`; without it all is as before.

- [ ] **Step 4: Guide.** A part `GamePicker` in `docs/ui-style.md` (what it is for: choosing a game wherever a page shows one at a time; tabs are for at most four fixed things) and the new prop at `PageFrame`; on `/dev/ui` one picker with 5 and one with 24 made-up games.

- [ ] **Step 5: Commit** `feat(ui): a picker for games, in place of a tab per game`

### Task 4: Leaderboard

**Files:** Modify `web/src/leaderboard/LeaderboardPage.tsx`, `leaderboard.css`, `strings.ts`, `LeaderboardPage.test.tsx`

**Interfaces:** Consumes `GamePicker`, `loadGames`, `gameTitle`, `AppPage`'s `picker`; `Board`, `keyOf` (`boards.ts`).

- [ ] **Step 1: Tests**, changing those that look for tabs:
  - The picker shows Overall, Crates and Bubbles; Crates has `#4` with "place 4" / "Platz 4" when `me.rank` is 4, nothing without `me`.
  - Choosing Bubbles leads to `/leaderboard#bubbles`. `/leaderboard#bubbles-rush` opens Rush, with "Bubbles" on the picker and "Rush" on the second button.
  - The second button is there only for a game with several boards; its list has all of Jewels' seven with their places, the open one checked; choosing Zen leads to `#jewels-zen`.
  - `#nosuchgame` shows Overall. Choosing Bubbles while Jewels Zen is open shows Bubbles' main board.
  - Over a level it starts on `start`, and choosing leaves the address alone.
- [ ] **Step 2: Build.** The picker's games are those of `games.json` that have a board. The boards button is a `Menu` with a checked `MenuItem` per board, its place as `hint`. The `Choice` goes, and `MODE_ICON` gets a sign for each mode from the icons there are.
- [ ] **Step 3: Commit** `feat(leaderboard): a picker for the game and one for its boards`

### Task 5: Achievements

**Files:** Create `web/src/achievements/Shelf.tsx`; modify `AchievementsPage.tsx`, `Overview.tsx`, `achievements.css`, `strings.ts`, `AchievementsPage.test.tsx`

**Interfaces:** Consumes `GamePicker`, `arrange`, `myGames`, `loadGames`; `countOf`, `Ring` (`parts.tsx`). Produces `Shelf(props: { games: { id: string; name: string; icon: string; defs: Def[] }[]; onGame: (id: string) => void })`.

- [ ] **Step 1: Tests**
  - `Shelf` with 24 games on `desktop`: 12 tiles and "Show all 24 games" / "Alle 24 Spiele zeigen"; a tap shows 24, the button is gone and the focus is on the 13th tile. On `phone` 9. With 12 games there is no button.
  - A tile is named "Crates, 1 of 3" with today's words for it, and opens the game; the focus then is on the picker's button (it was on the tab until now).
  - The picker's value for Crates is `1/3`. `#crates` opens the game, `#nosuchgame` everything.
  - Hidden games are last on the shelf.
  - The list "All games" is still on the overview.
- [ ] **Step 2: Build.** Order on a phone: total, shelf, almost there, recently earned, top collectors, all games. On wide screens as `Medals-Desktop` has it, with "All games" below "Almost there". `GameTab` stays as it is; its sticky row still has to stand right without tabs in the bar.
- [ ] **Step 3: Commit** `feat(achievements): a shelf with every game, and the picker`

### Task 6: Statistics

**Files:** Modify `server/internal/stats/mine.go`, `stats_test.go`; `web/src/stats/mine.ts`, `stats.test.tsx`; `web/src/settings/StatsTab.tsx`, `SettingsPage.tsx`, `strings.ts`, `settings.css`, `SettingsPage.test.tsx`; `web/src/stats/charts.tsx` (`Bars`)

**Interfaces:**
- Produces, Go: `MineGame` also has `Streak int "streak"`, `BestStreak int "bestStreak"`, `Recent []DaySeconds "recent"` (14 days, oldest first). TypeScript: the same on `MineGame`, all three optional (an older server).
- `Bar` gets `onClick?: () => void`; a row with it is a button.
- `export function barsOf(games: MineGame[]): { own: MineGame[]; rest: { count: number; seconds: number } | null; other: number }` in `mine.ts`.

- [ ] **Step 1: Go.** Extend `TestMyStats`: Crates has streak 2, best 3, `Recent[13].Seconds` 600; Hive streak 1, best 1, `Recent[13].Seconds` 60; Bubbles 0, 0 and 14 empty days. Read all games' days with one query (`GROUP BY game, day`) instead of one per game, and use `streaks`.
- [ ] **Step 2: `localStats`** gives the same three from the device's days; a test with the days of the Go test.
- [ ] **Step 3: `barsOf` test:** 6 games played: six own bars, no rest. 7 played: the five largest, rest `{ count: 2, … }`. Games never played are nowhere; `other` is never among them.
- [ ] **Step 4: Page tests:**
  - `/settings#statistics` shows all games; "Your levels" adds up solved, flawless, daily, on time, built and shared over all games.
  - Choosing Crates leads to `/settings#statistics-crates`; the Statistics tab stays marked. Then: its time with its share of all time ("{p} of all" / "{p} von allem"), its days with "of {n} you played" / "von {n}, an denen du gespielt hast", days in a row with the best, 14 days, its levels.
  - A tap on Crates' bar opens it, on "19 more games" / "19 weitere Spiele" the picker.
  - A game never played shows a `StateCard` with Play leading to it (not over a level).
  - Without the optional fields, days in a row and the 14 days are missing and nothing else breaks.
  - `#statistics-nosuchgame` shows all games. Signed out there are no levels.
- [ ] **Step 5: Build.** The picker is the first thing on the tab, no wider than 380 px. `SettingsPage` splits the tab at the first `-`. The table per game goes.
- [ ] **Step 6: Commit** `feat(statistics): all games together, and each game on its own`

### Task 7: When a game was last played

**Files:** Create `web/src/shared/last-played.ts`, `last-played.test.ts`; modify `web/src/shared/play/PlayFrame.tsx`, `PlayFrame.test.tsx`, `tabs.test.ts`

**Interfaces:** Produces `lastPlayed(): Record<string, number>` (reactive), `markPlayed(path: string, at?: number): void`.

- [ ] **Step 1: Tests.** Key `games.last-played`. `/hive/level/3`, `/jewels/zen` and `/bubbles/daily/2026-12-25` count for their game. `/hive`, `/hive/editor/abc`, `/crates/bench`, `/hive/try/2`, `/dev/ui` and `/settings` count for none. A later time stays when an earlier one comes. Two tabs keep both games.
- [ ] **Step 2: Build** with `gameOf` (`playtime.ts`) and `openShelf`. `PlayFrame` calls it once when it mounts, with `location.pathname`.
- [ ] **Step 3: Commit** `feat: remember which game was played last`

### Task 8: Home, what it knows

**Files:** Create `web/src/home/pick.ts`, `pick.test.ts`; modify `web/src/home/game.ts`, `game.test.ts`

**Interfaces:** Consumes `GameView`, `openHome`, `viewOf`; `lastPlayed` (Task 7); `arrange`, `myGames` (Task 2). Produces:

```ts
export type Shown = { game: Game; id: string; title: string; path: string; view: GameView | null; waiting: boolean };
/** `marks`: solved first; `next`: the ids whose challenge waits, in the given order. */
export function todayOf(shown: Shown[]): { solved: number; total: number; none: boolean; marks: Today[]; next: string[] };
/** Ids for Carry on: played last first, then games with progress in the given order, else the first game; at most `most`. */
export function carryOn(shown: Shown[], played: Record<string, number>, most: number): string[];
/** What Home shows: its games in their groups, and what was settled. Reads `myGames` once, and once more on `rearrange()` (the edit view closed). */
export function useHome(games: () => Game[]): {
  groups(): Arranged<Shown>; shown(): Shown[]; settled(): boolean;
  today(): { solved: number; total: number; none: boolean; marks: Today[]; next: string[] };
  carry(): string[]; rearrange(): void;
};
```

- [ ] **Step 1: Tests for the pure ones**
  - `todayOf` with solved, open, none, null: 1 of 4, marks `['solved', 'open', 'none', 'none']`, `next` the open one. `none` is true when no game has a challenge.
  - `carryOn`: played `{c: 5, a: 9}`, games a to d, d has progress: `[a, c, d]`. Nobody played and no progress: `[a]`. A game played that is hidden is not in `shown`, so it does not come.
- [ ] **Step 2: Tests for `useHome`**, with fake timers and `openHome` stubbed:
  - `settled()` turns true once all have answered, a failed one (`null`) counting as an answer, or after 2000 ms.
  - After that a late game changes its own `view`, but neither `today().next`, the order of the marks, `carry()` nor the groups. `today().solved` still follows.
  - `openHome` is not called for a hidden game; `rearrange()` after showing it again calls it.
  - Lists that come from the account after settling change nothing until `rearrange()`; before settling, on a device never edited (`!myGames.edited()` at the start), they are used at once.
- [ ] **Step 3: Build. Step 4: Commit** `feat(home): what comes next, worked out apart from the page`

### Task 9: Home, what it shows

**Files:** Create `GameArt.tsx`, `CarryOn.tsx`, `Today.tsx`, `Games.tsx`, `EditGames.tsx` and `Today.test.tsx`, `Games.test.tsx`, `EditGames.test.tsx` in `web/src/home/`; rewrite `HomePage.tsx`, `home.css`, `HomePage.test.tsx`; delete `GameCard.tsx`, `TodayStrip.tsx`, `TodayStrip.test.tsx`; modify `docs/ui-style.md`, `UiPage.tsx`

**Interfaces:** Consumes all of Task 8, `searchGames`. Produces `GameArt(props: { game: Game; shape: 'icon' | 'cover' })`: `icon` draws `picture`, `cover` draws `cover` or, in light, `coverLight`; without a picture, the line icon on the game's colour.

- [ ] **Step 1: Tests**
  - `HomePage`: "Continue with level 60" is the gold button and leads there; there is one gold button. A game that fails keeps its tile and its way. No list of games: message and Try again, as today. The number of today is "1 of 4" / "1 von 4".
  - `Today`: a holiday's greeting still says "Today’s challenges" below it (keep the two tests of `TodayStrip`); Pim's moods as today; 30 games give 30 marks, 31 a progress bar; all solved and none there yet give their lines.
  - `Games`: 8 games without search, 9 with; "Open today" leaves the games that wait and does not drop one that is solved while the list stands; search and filter together with nothing left show "No game fits." / "Kein Spiel passt."; groups with and without favorites; "2 hidden games" opens `/#edit`, one is "1 hidden game" / "1 ausgeblendetes Spiel".
  - A tile's two links: the game's page and today's challenge. The icon's name for screen readers says today's state.
  - `EditGames`: a star tapped fills (`aria-pressed`) and no tile changes its place; Done closes, then the game is in Favorites. A favorite that is hidden goes to Hidden, and shown again back to Favorites. Back in the browser closes it too, with the same result. All hidden: a `StateCard` "All games are hidden" / "Alle Spiele sind ausgeblendet" with the way to Edit.
  - Opening `/#edit` directly works, and Done then leads to `/`.
- [ ] **Step 2: Build** after `Fav-Desktop`, `Fav-Phone`, `Pick-Tablet`, `Pick-Phone-5` and the edit boards. Columns come from `data-layout` and the number of games shown (spec, "By layout"). Marks, tiles and cards have their size before anything is known. The hidden edit view is not in the page.
- [ ] **Step 3: Guide.** `GameArt`, the tile and the icon in `docs/ui-style.md` and on `/dev/ui`, there also Home's list with 24 made-up games.
- [ ] **Step 4: Commit** `feat(home): fewer things at once, favorites and hidden games`

### Task 10: The pictures

**Files:** Create `web/public/game-icons/<id>.svg` for the five games; rewrite `scripts/<id>-cover.cjs` for the five; replace `web/public/covers/*.webp`; modify `web/public/games.json` (`"picture": "/game-icons/<id>.svg"`, `coverShift` out), `README.md`

- [ ] **Step 1: Draw the icons** as SVG by hand, 256 × 256, without text, filters or fonts, under 6 KB each, ids in it prefixed with the game's. Spec, "Pictures", says what each shows. Shared by all: light from the upper left, one dark edge of 10 units, the object on 70 to 78 % of the square. Grounds to begin with: Crates deep teal, Hive warm brown, Jewels violet, Bubbles sky blue, Escape coral.
- [ ] **Step 2: Draw the covers** with the games' own renderers, 1200 × 675, each script with `[light]` for the light one; two to four large things, the upper left calm.
- [ ] **Step 3: Look at them** on one sheet: icons at 42 and 70 px, covers at 170 px, all five side by side, on dark and on light. Any two that can be mistaken for each other at the smallest size are drawn anew.
- [ ] **Step 4: Show the owner.** Put them on the canvas (`1049c4e6-d2c4-4267-a49a-12991323b285`) as a page "Pictures", at those sizes and in `Fav-Phone` and `Fav-Desktop`. **Wait for the owner's yes.** The other tasks go on with today's covers meanwhile.
- [ ] **Step 5: Put them in.** What's new and the cards of the modes use the covers too: look at both. `README.md`: what a new game brings and how each picture is made.
- [ ] **Step 6: Commit** `feat: new pictures for every game, one for its icon and one for its cover`

### Task 11: What stays written down

**Files:** Modify `docs/game-frame.md`, `README.md`, `AGENTS.md` (only if a path in it changed); create changesets

- [ ] **Step 1:** `docs/game-frame.md`: the row "Home page", and what a new game needs for the picker, the shelf, the statistics and its two pictures. `README.md`: "The home page" and "Adding a game", `my-games.ts` and its endpoint.
- [ ] **Step 2:** Changesets, with these commands:

```
pnpm changeset add minor feat "Favorites and hidden games: Edit on the home page puts the games you like first and hides those you don't play, on all your devices."
pnpm changeset add minor feat "Statistics for each game on its own: time, days in a row, the last 14 days and its levels."
pnpm changeset add patch improve "A calmer home page with new pictures, and one button to choose the game in the leaderboard, achievements and statistics."
```

- [ ] **Step 3:** Ask the owner whether What's new gets an announcement. **Step 4: Commit** `docs: the views for many games`

### Task 12: Check all of it

- [ ] **Step 1:** Rebase onto `origin/main`. If `0020` is taken there, renumber the migration.
- [ ] **Step 2:** `pnpm typecheck`, `pnpm test`, `pnpm test:go`, `pnpm test:daily`, `pnpm test:release`, `pnpm build`: all pass. Fix what they find.
- [ ] **Step 3:** Look at the running app (`pnpm dev` with `pnpm server`): Home, its edit view, Leaderboard, Achievements, Statistics, each as page and, but for Home, over a level; in all five layouts and at 360 × 640; light and dark; English and German; with 5 and with 24 games (a local `games.json` that is not committed). `cutOff()` finds nothing. Compare with the boards and fix what differs.
- [ ] **Step 4:** By hand, with the development sign-in: two browsers with one account (a favorite in one is in the other after its next visit); another account in the same browser; offline edits that go out later.
- [ ] **Step 5:** A fresh reviewer reads the whole branch against the spec and the Review Focus. Fix, and run Step 2 again.
- [ ] **Step 6:** Fast-forward `main` and push it, once the pictures of Task 10 are approved and in. The release itself is the owner's.
