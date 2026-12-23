# The new look: progress and decisions

Kept while [the design](specs/2026-12-23-ui-rework-design.md) is built, for whoever carries on (also after a break or a compacted
conversation) and for the report to the owner at the end.

**How it runs** (the owner, 2026-12-23): plan and build step by step in one session, without stopping for approval in between, no
release. On the branch `ui-rework`: commits without test runs, all tests once at the end of a step, then `main` is fast-forwarded. Sub-agents build in
parallel and compare every finished screen with the approved boards. At the end: a report with the decisions below and what to look at closely.

## Where it stands

| Step | Plan | State |
|---|---|---|
| 1 Style guide and shared parts | [plan](plans/2026-12-23-ui-rework-1-shared-parts.md) | done, reviewed, findings fixed |
| 2 Play areas | [plan](plans/2026-12-23-ui-rework-2-play-areas.md) | done, reviewed; findings fixed |
| 3 Home and the overviews | [plan](plans/2026-12-23-ui-rework-3-home-and-hubs.md) | built, compared with the boards, findings fixed |
| 4 Settings, Achievements, Leaderboard, dialogs | [plan](plans/2026-12-23-ui-rework-4-app-pages-and-dialogs.md) | built, compared with the boards, findings fixed |
| 5 Editors | [plan](plans/2026-12-23-ui-rework-5-editors.md) | built, compared with the boards, findings fixed |
| 6 Finish | | done: old styles gone, announcement in What's new, the whole branch reviewed in three parts and its findings fixed, every check run |

## Decisions

Each with why, and what it costs if it was wrong.

1. **Today's styles go into a cascade layer** (`styles/old.css`), so new parts win without touching old sheets. If wrong: little, the
   layer goes away with the last old sheet.
2. **A test keeps the guide complete**: every shared part has a heading in `docs/ui-style.md` and a section on `/dev/ui`.
3. **Endless, sharing, Rush, today's players and achievement numbers**: as written in the design under "Endless and its Options" and
   "Settled where the screens leave room".
4. **Rooms of Crates are not turned on an upright phone**, although the pictures show level 60 turned by 90° there: the design says that how a board
   is drawn stays. The outer walls were first shown only in part, as in the pictures; the owner did not want that (2026-12-23): **a level is always
   shown whole**. Turning the room would make the board larger; it can be added later.
5. **Menus hold raised buttons**, as on the boards, not flat rows. **The cobweb** hangs in the right corner.
6. **Long tab names are parted where we say** (soft hyphens), as not every browser can hyphenate German.
7. **Smaller rulings of step 1** (each costs little or nothing if wrong): vitest may read `?raw` style sheets; the layout is watched from
   `main.tsx`; the last action of a dialog is the main one; `Menu` can be a dialog for settings at a button; a picture of Pim never takes the
   scarf off the running game's Pim (`aside()` in `paint.js`); page menus have one list, no separate group for the app.

8. **Play areas (step 2)**, where the screens left room or something else seemed better:
   - A tip's arrow stays until the move it points to is done; the message goes with the next move.
   - "Stuck" opens by itself every time a level newly gets stuck, not once per level.
   - An own level played freely says "Solved! Not recorded" on the board; no win dialog, as nothing is won.
   - A level left in the middle remembers its tips and having been stuck, so a reload gives no clean win.
   - Bubbles' Power is not greyed out while it charges: a tap says how many bubbles are missing. A tap on the cannon swaps, too. A lost level is not kept.
   - Bubbles' line "Only n bubbles left" is gone; the counter says it.
   - Rush's end says "6th", not "6th of 38" (the server does not send how many). Speed shows what the board really does while Faster is held.
   - Hive: Extreme and Unfair show only as the difficulty's name in More. A note too long for beside its sign goes across the phone at the top.
   - While a level loads, the frame shows the way back, the level and More, not the greyed tools.
   - R restarts without asking on a desktop, as designed; an achievement's notice stays while the focus is in it; "How others did" stays empty until the
     new results are there, rather than showing the old place for a moment.
9. **Overviews (step 3)**: today's challenge stays on the Levels tab when it is solved (it says so), so nothing jumps; the tab stays "Challenges" in German,
   as decided on 2026-12-16; a game describes itself once (`HubGame`), and Rush, Zen and Legacy are just further views of a tab.
10. **Endless**: "Options changed" does not count a pick that only waits while Surprise me is on. Hive's sizes are matched to the difficulties by the number of
   cells, not measured. After a level made with the old "Play custom", New level follows the Options.
11. **Overviews, more**: English dates have the day first everywhere ("23 December"), as on the boards. Coming back with a day just solved brings the week into view, so
   the change is seen. The year in review is a card that opens a dialog. When no level fits a filter, all games use the same words. "Zen has moved" keeps the picture's order of
   buttons. "No level found" leads to the Options, also from inside a level. Pictures of Crates' levels are dressed for the holidays everywhere. That Zen's move was told is
   kept with the account.
12. **Settings, Achievements, Leaderboard, dialogs (step 4)**:
   - What opens by itself comes in order: sound, beta notice, help or Much is new, What's new. The sound question closed with Escape leaves everything muted.
   - Over a running Rush, signing in, linking an account and changing the language ask first, as the run is lost.
   - Rush ranks longer runs higher, as the server does today. Large counts are written short where there is no room (12.3k).
   - Which achievements exist is a list on the server (`current.json`), kept true by a test; medals of players count only those.
   - With three players or fewer the leaderboard shows how points are counted instead of an empty list.
   - The win title is gold only with three stars, green with fewer. Stuck's red is a little darker than on the board, so white text can be read on it.
   - A dialog whose text scrolls fades out above its buttons. A chosen part is gold in settings, the leaderboard's modes and the help, else outlined.
   - The username field's cross is raised in Settings and flat in the leaderboard and on the home page, as on their boards.
13. **Editors (step 5)**:
   - Escape closes what is open and then leads back like the arrow. Z, Y and S work with and without Ctrl. A shared level keeps More on large screens. A level that is gone says so.
   - Clear asks no more: Undo brings everything back, in Bubbles also Shuffle shots and the power meter, in Hive the shape of the cells.
   - Crates: the room grows where one draws, to 24 by 20 with its walls. Generate has a size of its own. A level made from another one says why its solution is not shown.
   - Bubbles: a colour picked after a stone or Erase brings back the last coloured kind.
   - Hive: Generate starts at Medium and fills the comb that is drawn; it offers no Extreme, as before.
   - Who saw the old tips of Bubbles' or Hive's editor does not get the new cards by themselves (More, How it works).
   - In German, Undo and Redo show "Zurück" and "Vor" there; the long words were cut off. Screen readers get the long ones.

14. **The final review (step 6)**:
   - A new version is offered on the games' overviews too, with the home page's card (`Message`), never in a level.
   - A clock is corrected only by an answer that came at once, and not when it is off by whole quarters of an hour up to 14 hours: that is a
     clock set right by hand under a wrong time zone. If wrong: a clock really off by such a step stays as it was before the rework.
   - Crates and Bubbles mark the level left in the middle on their overviews, as Hive does.
   - An editor without changes of its own takes in a newer version that comes from another device; with changes, what is saved here is the newer one.
   - More offers the leaderboard only where the server offers signing in.
   - Bubbles: Tab moves through the buttons and swaps no more (S and X do); Space shoots unless a button was reached with the keyboard.
   - In German the daily level is "Tagesaufgabe" everywhere, and the tab "Challenges" in all three games.
   - Signing in from anywhere says how it went in a pop-up; the pages with words of their own keep theirs.

## Left on purpose

- Two tabs of the app overwrite each other's stores (as before the rework): signed in, the server brings the results back; signed out they are lost.
- Top collectors is worked out anew on every request, and open without signing in. Only a host with very many players would notice.
- A win dialog of Crates with a rating scrolls on very small phones on their side (568 by 320).

## Small things left from the reviews


- Step 1's are done; only `disabled` on a `MenuItem` that is a link does nothing (no menu has one).
- To try on real devices: the page behind a veil must not scroll; the on-screen keyboard over a dialog.

## To look at closely

- `/dev/ui` (every shared part) and `/dev/ui?page=1` (a page in the frame), on the dev server.
- The holiday edges I drew without a picture: New Year, Carnival, Valentine's Day.


## For whoever carries on

- Local copies of every approved board, with a viewer: `C:/Users/masch/AppData/Local/Temp/claude/s/896181079735/scratchpad/boards.md`
  (may be gone after a reboot; the canvas has them all).
- Task records and rulings of the plan being built: `.superpowers/sdd/<plan>/progress.md` (git-ignored).
