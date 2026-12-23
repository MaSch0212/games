# The new look: progress and decisions

Kept while [the design](specs/2026-12-23-ui-rework-design.md) is built, for whoever carries on (also after a break or a compacted
conversation) and for the report to the owner at the end.

**How it runs** (the owner, 2026-12-23): plan and build step by step in one session on main, without stopping for approval in
between, no release. At the end: a report with the decisions below and what to look at closely.

## Where it stands

| Step | Plan | State |
|---|---|---|
| 1 Style guide and shared parts | [plan](plans/2026-12-23-ui-rework-1-shared-parts.md) | being built |
| 2 Play areas | | |
| 3 Home and the overviews | | |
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

## To look at closely

(filled as it is built)

## Found on the way

- `web/src/btn-*.png`: four pictures nobody uses, in the repo since ea1e3ad. Goes in step 6.

## For whoever carries on

- Local copies of every approved board, with a viewer: `C:/Users/masch/AppData/Local/Temp/claude/s/896181079735/scratchpad/boards.md`
  (may be gone after a reboot; the canvas has them all).
- Task records and rulings of the plan being built: `.superpowers/sdd/<plan>/progress.md` (git-ignored).
