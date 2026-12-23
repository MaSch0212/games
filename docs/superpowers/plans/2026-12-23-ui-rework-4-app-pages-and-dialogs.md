# UI rework, step 4: Settings, Achievements, Leaderboard, dialogs

> **For agentic workers:** each task goes to a sub-agent in its own worktree, all at the same time; tests are written with the code and run once at the
> end of steps 3 and 4 together. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the three app pages and every remaining dialog in the new look, on all layouts, dark and light, English and German.

**Architecture:** `AppPage` (`web/src/shared/page/AppPage.tsx`, there already) is the frame of the three pages, as a page and over a level
(`over`); `useAppTab` keeps the open tab in the address or, over a level, to itself. A page is one component used in both places.

**Tech Stack:** SolidJS, `shared/ui`, `shared/page`, Go server for the two new numbers.

**Spec:** [design](../specs/2026-12-23-ui-rework-design.md), [screens](../specs/2026-12-23-ui-rework-screens.md) ("Settings", "Achievements",
"Leaderboard", "Dialogs", "Loading, errors, empty lists", "Light look").

## Global constraints

- `docs/ui-style.md` and `AGENTS.md` hold: shared parts, variables, no hex colours, no width media queries, nothing cut off, reduced motion, sounds, en and de.
- Players without a username are in no list, no place, no count (server side).
- Nothing in these pages over a level leads away from the level, except signing in, which comes back to it.
- Old styles, strings and components that a task replaces go in the same task.
- No dialog of the browser's own (`alert`, `confirm`) is left after this step, except in the editors (step 5).

## Review focus

- A tab in the address that does not exist (an old link, `#stats` while signed out): the first tab, never an empty page.
- Over a level: a clock that stands still, keys that do nothing in the game, the focus back where it was, the same size on every tab.
- No server, offline, an older server without the new fields: the page says so or leaves the part out, never an error.
- Very long names, 0 and 1 entries, the player alone on a board, equal scores.
- Several first-start dialogs at once: one after the other, in the order sound, beta, What's new.

## Tasks

### Task 1: Settings and statistics

**Files:** `web/src/settings/` (`SettingsPage.tsx`, `General.tsx`, `PimTab.tsx`, `AccountTab.tsx`, `StatsTab.tsx`, `strings.ts`, `settings.css`),
`web/src/stats/MyStats.tsx` and `charts.tsx` as far as the tab uses them, `web/src/crates/Wardrobe.tsx`.
**Produces:** `SettingsPage(props: AppPageProps)`; tabs `general`, `pim`, `account`, `statistics`; `UsernameField` in `web/src/shared/UsernameField.tsx`
(`{ onSaved?, onClose, start? }`), which Task 3 uses in the card on the leaderboard.

- [ ] The four tabs as on the boards, two columns from the tablet on; everything works at once; volumes keep today's behaviour and sound.
- [ ] Account: named, without a name, naming, removing, not signed in, no sign-in on this server (no tab), delete asks with `ask()`, the sync line.
- [ ] Statistics from this device only, or from the account; columns say their day on a tap; Table.
- [ ] Testing options and the admin link stay for those who have them; the admin link never over a level.
- [ ] Tests, guide, changeset.

### Task 2: Achievements

**Files:** `web/src/achievements/` (`AchievementsPage.tsx`, `Overview.tsx`, `GameTab.tsx`, `Collectors.tsx`, `achievements.css`), server
`internal/achievements/players.go`, its route `GET /api/achievements/players`, `docs/game-frame.md`.
**Produces:** `GET /api/achievements/players` → `{ count, entries: [{ rank, username, achievements, medals, me? }], me }`, public, only current
achievements and players with a username, most achievements first, then medals, then who had them first; at most 200 entries, `me` also below them.
`almostThere(defs, 3)` in `store.ts`.

- [ ] Server with tests: hidden players, ties, an achievement that no longer exists, `me` below the list.
- [ ] Overview: total, Almost there, a ring per game, Recently earned (left out when empty), Top collectors with the player's neighbours, all games' own.
- [ ] A game's tab: jump buttons that follow the scrolling, one level of medals per achievement, details on a tap.
- [ ] All players: a dialog on the page, a view in the same dialog over a level.
- [ ] Tests, guide, changeset.

### Task 3: Leaderboard

**Files:** `web/src/leaderboard/` (`LeaderboardPage.tsx`, `MyPlace.tsx`, `Podium.tsx`, `Board.tsx`, `leaderboard.css`), server `internal/leaderboard/`.
**Produces:** on every board of `GET /api/leaderboard`, when the player is on it, `me.next = { rank, username, behind }`: the next player ahead and how
far (points, or ms). Missing for the first.

- [ ] Server with tests: below the end of the list, first place, equal scores (the next one with a better score), Rush (less is better).
- [ ] Own place, podium (stats on a tap), the list, dots and the own row below it, how points are counted folded away, several boards of a game.
- [ ] The card in place of the own rank: not signed in, no username (names itself in the card), nothing solved, empty, failed.
- [ ] Tests, guide, changeset.

### Task 4: Help and the dialogs a game opens

**Files:** `web/src/shared/HelpBook.tsx`, `Carousel.tsx`, `MuchNew.tsx`, `BetaNotice.tsx`, the games' help dialogs and scenes' frames, their styles.

- [ ] The help keeps its words, its scenes and its layout; its look follows the boards, on `Dialog`; help that opens by itself has no list and no cross.
- [ ] A game in beta, Much is new here.
- [ ] Tests, guide.

### Task 5: What's new, sound, pop-ups

**Files:** `web/src/shared/WhatsNew.tsx`, `SoundSetup.tsx`, `VolumeRow.tsx`, `web/src/achievements/Toast.tsx`, their styles, `docs/audio.md`.

- [ ] What's new: a card per announcement, Back and Next, Got it; with the phone on its side only the text scrolls. The redesign's own card comes in step 6.
- [ ] Sound at the first start: both muted at 50 % and 25 %; the button and the slider turn a volume on; Done keeps it.
- [ ] Pop-ups: five seconds, the line, the whole of it is the link, one after the other, clear of Back and of the result.
- [ ] Tests, guide, changeset.

### Task 6: Round at the end (main session, with step 3's)

- [ ] Visual reviews by sub-agents of every screen; all tests; a review of the whole branch; fixes; `main` fast-forwarded.
