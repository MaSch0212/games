# The new look: progress and decisions

Kept while [the design](specs/2026-12-23-ui-rework-design.md) is built, for whoever carries on (also after a break or a compacted
conversation) and for the report to the owner at the end.

**How it runs** (the owner, 2026-12-23): plan and build step by step in one session on main, without stopping for approval in
between, no release. At the end: a report with the decisions below and what to look at closely.

## Where it stands

| Step | Plan | State |
|---|---|---|
| 1 Style guide and shared parts | [plan](plans/2026-12-23-ui-rework-1-shared-parts.md) | done, reviewed, findings fixed |
| 2 Play areas | [plan](plans/2026-12-23-ui-rework-2-play-areas.md) | built, being reviewed |
| 3 Home and the overviews | [plan](plans/2026-12-23-ui-rework-3-home-and-hubs.md) | planned |
| 4 Settings, Achievements, Leaderboard, dialogs | | |
| 5 Editors | | |
| 6 Finish | | |

## Decisions

Each with why, and what it costs if it was wrong.

1. **Today's styles go into a cascade layer** (`styles/old.css`), so new parts win without touching old sheets. If wrong: little, the
   layer goes away with the last old sheet.
2. **A test keeps the guide complete**: every shared part has a heading in `docs/ui-style.md` and a section on `/dev/ui`.
3. **Endless, sharing, Rush, today's players and achievement numbers**: as written in the design under "Endless and its Options" and
   "Settled where the screens leave room".
4. **Rooms of Crates are not turned on an upright phone**, although the pictures show level 60 turned by 90° there: the design says that how a board
   is drawn stays. Instead the outer walls are shown only in part (as in the pictures), which makes the board about a third larger. Turning
   the room would be a further gain; it can be added later.
5. **Menus hold raised buttons**, as on the boards, not flat rows. **The cobweb** hangs in the right corner.
6. **Long tab names are parted where we say** (soft hyphens), as not every browser can hyphenate German.
7. **Smaller rulings of step 1** (each costs little or nothing if wrong): vitest may read `?raw` style sheets; the layout is watched from
   `main.tsx`; the last action of a dialog is the main one; `Menu` can be a dialog for settings at a button; a picture of Pim never takes the
   scarf off the running game's Pim (`aside()` in `paint.js`); page menus have one list, no separate group for the app.

## Small things left from the reviews

To be done in step 6 unless something else gets there first.

- Step 1: Safari does not focus a tapped button, so the focus may be lost when something closes without `opener` (`overlay.ts`); controls hidden by CSS
  count as focusable (`overlay.ts`); a `MenuItem` with `href` drops its `onClick`, and `disabled` does nothing there; a mouse attached without the
  window changing is noticed only at the next resize (`layout.ts`).
- To try on real devices: the page behind a veil must not scroll; the on-screen keyboard over a dialog.

## To look at closely

- `/dev/ui` (every shared part) and `/dev/ui?page=1` (a page in the frame), on the dev server.
- The holiday edges I drew without a picture: New Year, Carnival, Valentine's Day.

## Found on the way

- `web/src/btn-*.png`: four pictures nobody uses, in the repo since ea1e3ad. Goes in step 6.

## For whoever carries on

- Local copies of every approved board, with a viewer: `C:/Users/masch/AppData/Local/Temp/claude/s/896181079735/scratchpad/boards.md`
  (may be gone after a reboot; the canvas has them all).
- Task records and rulings of the plan being built: `.superpowers/sdd/<plan>/progress.md` (git-ignored).
