# UI rework, step 2: play areas

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every level of Crates, Bubbles (with Zen and Rush) and Hive is played in one shared frame, with as much room for the board as possible.

**Architecture:** `web/src/shared/play/` holds the frame, More, how others did, the win dialog, the lost card and the pages over a level. A game
passes words, values, tools and its board. The frame's elements are the same in every layout; only `play-frame.css` moves them by `[data-play]`.
The canvas renderers stay, but learn where the frame leaves room.

**Tech Stack:** SolidJS, CSS grid, canvas; Go for the results.

**Spec:** `docs/superpowers/specs/2026-12-23-ui-rework-design.md`, then `…-screens.md` ("Play areas", "Over a level"), then the boards.

## Global Constraints

- Shared parts never ask which game they are in. Parts of step 1 are used, not copied (`docs/ui-style.md`).
- Nothing moves because of a text; changing values sit in `FixedValue`. Checked with `1:23:45`, `12,480`, `999`, and in German.
- Back is always top left, for the left-handed too. Messages lie over the board, at their button; each can be closed and opened again at no cost.
- The board is never smaller than today at 390 × 844, 844 × 390, 360 × 640, 820 × 1180 and 1440 × 900.
- Rules, levels, points and sounds stay. New sounds follow `docs/audio.md`. English and German for each new text.
- The editors, `/hive/try`, bench pages and `StatsOverlay` keep working with today's styles until step 5.
- Each task: failing test first, `pnpm typecheck`, its tests, a look at the boards named, commit. Changesets with the game tasks.

## Review Focus

1. Settings are opened over a level in play and closed again: same move, same undo history, clock not run on (Task 5).
2. The phone is turned in the middle of a level, with the drawer or a message open: nothing lost, nothing under a button (Task 2).
3. A saved level no longer fits (its rows changed, half-written storage): it starts fresh, without an error (Task 6).
4. The results cannot be loaded (offline, not signed in, no username, a level nobody solved): the line and the list say so, playing goes on (Task 3).
5. The keys: Escape closes what is on top and never also pauses or leaves; Enter in the win dialog leads on; R with a dialog open restarts nothing (Tasks 2, 4, 7 to 10).

## Files

| File in `web/src/shared/play/` | Holds |
|---|---|
| `PlayFrame.tsx`, `play-frame.css` | `PlayFrame`, `Tool`, `Values` |
| `PlayMenu.tsx`, `play-menu.css` | The drawer and the menu, with the results turned over |
| `Others.tsx`, `others.css` | `useOthers`, the line and the list "How others did" |
| `WinDialog.tsx`, `win-dialog.css`, `Confetti.tsx` | The win dialog of every game |
| `LostCard.tsx` | The card beside or under a lost board |
| `OverLevel.tsx` | Settings, Achievements, Leaderboard as a dialog |
| `kept.ts` | The level in play on the device |
| `PlayFailed.tsx` | A level that does not load, or is gone |

---

### Task 1: Results of any level (server)

**Files:** Modify `server/internal/leaderboard/daily.go` (+ test), `server/internal/auth/handlers.go` (+ test)

**Interfaces — Produces:** `leaderboard.Results(ctx, db, g games.Game, id string, me int64, now time.Time) (LevelResults, error)`; `sql.ErrNoRows` for a level that is
not the game's own (campaign, daily, holiday, legacy ones), not active, or not out yet. `GET /api/{crates|bubbles|hive}/levels/{id}/results` with
`{ par, solved, entries, me }`, entries as in the daily results. `Daily` finds the id of its day and calls it.

- [ ] Tests: campaign level listed best first with `me` and its rank; players without a username are neither listed nor counted; a holiday level whose day is not here and a community level give 404; the daily answers stay as they are.
- [ ] See them fail, implement, `pnpm test:go`, commit.

### Task 2: The frame

**Interfaces — Produces:**

```ts
PlayFrame(props: {
  back: BackTo; onLeave?: (e: MouseEvent) => void;
  level: { kind?: string; name: string; full?: string; tier?: number; tierName?: string; note?: JSX.Element }; // note: in place of the difficulty
  values?: JSX.Element; meter?: JSX.Element;      // meter: a row of its own on a phone, inline elsewhere (Bubbles)
  tools?: JSX.Element;                            // Tool buttons, the most used one last
  bar?: JSX.Element;                              // desktop only: before the tools (Restart)
  menu: PlayMenuProps; menuOpen: boolean; onMenu: (open: boolean) => void;
  center?: JSX.Element;                           // Hive's switch
  under?: boolean;                                // the board lies under everything (Hive)
  pad?: JSX.Element;                              // the arrow buttons
  children: JSX.Element })
Tool(props: { icon; name; key?: string; count?: string | number; kind?: 'raised'|'gold'|'red'|'violet'; pressed?; disabled?; label?; sfx?; fill?: number; onClick; ref? })
Values(props: { children }), Value(props: { name?: string; icon?: JSX.Element; value: string; usual: string; sub?: string; title?: string })
```

- Places: `phone` head on top, More bottom left, tools bottom right; `phone-side` back, level and values in a column at the left, More top right, tools bottom right; `tablet` and `tablet-side` head with More at its right, tools bottom right; `desktop` one bar: back, level, values, `bar`, tools with their keys, More.
- Left-handed: upright the bottom row is mirrored; on its side More and tools go below Back, level and values to the right. Back stays.
- A name that does not fit gets smaller, then two lines, then "…".
- [ ] Tests: every element once in every layout; `data-hand`; turning keeps the children's state; the key shows on desktop only; the count is in the tool's name; the name's steps (`nameFit(box, w)`).
- [ ] Implement, guide, `/dev/ui?play=1`, compare with `Crates`, `Crates-Side`, `Crates-Left`, `Crates-Left-Side`, `Crates-Arrows`, `Crates-Arrows-Side`, `Crates-Tablet`, `Crates-Tablet-Side`, `Crates-Desktop-Top`; commit.

### Task 3: More and how others did

**Interfaces — Produces:**

```ts
PlayMenuProps = {
  goals: { icon: JSX.Element; text: string }[];        // what 3 stars take, ...
  best?: { stars: JSX.Element; text: string } | null;  // null: not solved yet
  others?: Others;                                     // useOthers(...); none for Zen, Rush, own and shared levels
  restart?: { name?: string; onRestart: () => void; sure: () => boolean };  // sure: ask "Sure?" for three seconds
  help: () => void; edit?: () => void; resume: string; extra?: JSX.Element;
}
useOthers(url: () => string | null, words: { result: (r: Result) => string; marks: (r: Result) => JSX.Element }): Others
```

- Touch: `Drawer` with Back, name in full, difficulty in words, card, tiles, gold button, app icons. Desktop: `Menu` without Back, Restart and the gold button.
- The line: "4th of 23" / "23 solved it" / "Nobody has solved it yet" / "Not connected". The list replaces the content in place, the arrow leads back. Loaded when More opens and after a win.
- [ ] Tests: both forms; "Sure?" and its end after 3 s; the four texts of the line; the list with you below the first ones; Escape in the list goes back first.
- [ ] Implement, compare with `Crates-Drawer`, `Crates-Restart`, `Crates-Results`, `Crates-Desktop-More`, `Crates-Desktop-Results`; commit.

### Task 4: Won and lost

**Interfaces — Produces:**

```ts
WinDialog(props: {
  title: string; mood: 'gold'|'green'|'blue'; stars?: number; tip?: boolean;   // tip: silver stars, no rays, no badges
  badges: { first?: string; second?: string };                                  // their names
  numbers: { value: string; name: string; good?: boolean; count?: number }[]; big?: string; best?: boolean;
  text: string; others?: Others; line?: JSX.Element; rate?: JSX.Element; confetti: 'crate'|'bubble'|'honey';
  outfit?: Outfit | null; back: BackTo; again: { name: string; onAgain: () => void }; next?: { name: string; onNext: () => void } })
LostCard(props: { title: string; text: string; undo: { name: string; onUndo: () => void }; again: { name: string; onAgain: () => void } })
```

- The place of the stars and badges is always kept. The badges drop in with today's animation and sounds (`winScreenSounds`).
- `LostCard` covers the foot of the board on a phone, stands beside it elsewhere; Back stays usable.
- [ ] Tests: focus on the main button (`next`, else `again`), Enter, badge space kept, silver with a tip, reduced motion shows the end at once.
- [ ] Implement, compare with `Crates-Win`, `Crates-Win-2`, `Crates-Win-Side`, `Crates-Win-Desktop`, `Hive-Win-Tip`, `Bubbles-Lost`, `Bubbles-Lost-Side`, `Bubbles-Lost-Desktop`; commit.

### Task 5: Settings, Achievements, Leaderboard over a level

- `OverLevel(props: { page: 'settings'|'achievements'|'leaderboard'; game: string; onClose })`: a full `Dialog` with today's content of the page, on the game's tab. The pages' content moves into components that both use.
- What leaves the page from there (sign in, language) keeps the address to come back to.
- [ ] Tests: opening and closing keeps the level mounted; Escape closes only the dialog; the game's tab is open. Implement; commit.

### Task 6: The level in play (Crates, Bubbles)

- `kept(game)`: `load(id, check)`, `store(id, data)`, `clear(id)`; key `games.<game>.play`, at most 20 levels, the oldest go first; a `check` that fails drops the entry.
- Crates keeps the moves as letters and replays them (`rows` must be the same); Bubbles its states and history. Won or restarted: cleared.
- [ ] Tests: round trip with undo; changed rows, broken JSON and full storage start fresh. Implement; commit.

### Task 7: Crates

- `Game.tsx` in the frame; `HeadActions`, `.notes`, `.hint`, `WinDialog.tsx`, `ResultsDialog.tsx` go; the egg hunt stays until step 3.
- Messages as `Bubble` at their tool: tip (thinking, found, none), stuck (opens once by itself, red tool in Tip's place, Undo to safe point, Restart), Pull, "Not checked".
- The renderer: outer walls that hold nothing are shown to 0.57 of a tile (`crop`), the largest tile 84 px.
- [ ] Tests: `crop` per side; stuck opens once; second tap on Tip hides and shows at no cost; a level from the store. Every board named "Crates-". Changeset; commit.

### Task 8: Bubbles' levels

- Points in the star meter; bubbles left on the cannon's plate, red at three and fewer; the reserve with the swap sign, on the hand's side with Pim; rows out of sight as a tab at the top; fireflies as a value; Power in the tools (desktop: on the floor at the left); no way to win as in Crates; `LostCard`.
- [ ] Tests: Power's states (charging, ready, loaded: "Put back"), doomed opens once, levels from the store. Every board named "Bubbles-". Changeset; commit.

### Task 9: Zen and Rush

- `Arcade.tsx` in the frame; help in `HelpBook`; New board asks with `ask()`; Faster as a held tool; the run's end with `WinDialog` (`big`) and the line to Leaderboard; the clock stands while anything lies over it.
- [ ] Tests: the clock stands; New board asks only under way. Boards `Zen`, `Zen-Drawer`, `Rush*`. Changeset; commit.

### Task 10: Hive

- The board under everything; `setInsets(top, right, bottom, left)` from the frame's measured parts; zoomed or moved it runs to every edge. Values: mistakes, clock face; caps left in More. More pauses; the clock opens the drawer on touch; a level with progress opens with it.
- On a phone Pim is outside the edge and looks in at a mistake and at a win; elsewhere he stands on his ledge. Tip and mistake as `Bubble` beside the sign.
- [ ] Tests: insets; what pauses; "Understood" keeps the highlight. Every board named "Hive-". Changeset; commit.

### Task 11: Loading and failing

- `PlayFailed`: offline or an error (Try again, Back), gone (a shared level: says so, leads to the Workshop). Loading shows the frame with quiet shapes after 300 ms.
- [ ] Tests; all three games; commit.

### Task 12: The round at the end

- [ ] A list of today's actions in the three play areas, each found again. Old styles only the play areas used go. `docs/game-frame.md`, README and guide are true.
- [ ] `pnpm typecheck`, `pnpm exec vitest run web/src`, `pnpm test:go`, `pnpm build`; the five layouts, dark and light, German, longest values, reduced motion, offline.
