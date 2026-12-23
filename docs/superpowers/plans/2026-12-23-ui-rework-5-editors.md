# UI rework, step 5: the editors

> **For agentic workers:** Task 1 first, then Tasks 2 to 4 at the same time, each by a sub-agent in its own worktree. Tests are written with the code and run
> once at the end of the step. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the three level editors in one frame, usable with a thumb, with everything for drawing near it, on all layouts, dark and light.

**Architecture:** `web/src/shared/edit/` holds what the editors share: the frame, the tool row and its sheet, More, the solution player, the problems
line, the dialogs (share, leave, generate) and how a level under construction is kept, saved and undone. A game brings its board, its tools and its checks.

**Tech Stack:** SolidJS, `shared/ui`, the layouts of the play areas (`playLayout()`), the games' renderers.

**Spec:** [design](../specs/2026-12-23-ui-rework-design.md), [screens](../specs/2026-12-23-ui-rework-screens.md) ("Level editors", "Light look" → Editors, "Loading, errors").

## Global constraints

- `docs/ui-style.md` and `AGENTS.md` hold; `shared/edit/` is under the same checks as `shared/ui/` (`guide.test.ts`).
- What an editor can do today stays possible; what players already saved opens as before; no save format changes.
- The same controls in the same place in every game; never `if (game === …)`.
- No `alert`, `confirm` or `beforeunload` text of our own, except the browser's own question when the tab is closed.
- Old editor styles, strings and components go with the task that replaces them.

## Review focus

- Drawing while a drawer, sheet or bubble closes: the tap that closes it never paints.
- Undo and Redo across Clear, Generate, Shuffle shots, a room that grew, a rename.
- A level opened by an address that does not exist, or shared by someone else: said, no empty editor.
- The browser's back button, Escape and Back with changes: one dialog, and Save there really saves before it leaves.
- Two fingers: zoom and move never paint; a pen or a mouse on a tablet.

## Tasks

### Task 1: The frame and what the editors share

**Files:** `web/src/shared/edit/` (`EditFrame.tsx`, `ToolSheet.tsx`, `EditMenu.tsx`, `SolutionPlayer.tsx`, `Problems.tsx`, `ShareDialog.tsx`, `leave.tsx`,
`GenerateDialog.tsx`, `history.ts`, `strings.ts`, styles), an example at `/dev/ui?edit`, the guide.
**Produces:** those parts, documented by types and in the guide, so that Tasks 2 to 4 need nothing else shared. `history.ts`: undo and redo of any level value.

- [ ] Frame: back, name in place, result line, dot on Save, tool row, Undo, Redo, Erase, Play; five layouts; left hand.
- [ ] Sheet of all tools in groups with names, the picked one first in the row; More; desktop panels.
- [ ] Solution player with the slider; problems line with its list; own, shared and "Try it" states.
- [ ] Share (name, signed out, no connection, sending), Leave (Save and leave, Leave, Stay), Generate and "Making a level" (shared with Endless).
- [ ] Tests, guide.

### Task 2: Crates

- [ ] The editor in the frame; every tile in groups; zoom with two fingers; no fixed size: the room grows and shrinks at its dotted ring, 24 × 20 at most.
- [ ] Clear, How it works (new), Generate with its size choice.
- [ ] Tests (growing, shrinking, limits, the entrance's walls), changeset.

### Task 3: Bubbles

- [ ] Colours as the row, the kinds in two groups; tall levels scroll; Shuffle shots, Clear without a question, the power meter.
- [ ] Tests, changeset.

### Task 4: Hive

- [ ] The board under the controls; clue names; Erase draws gaps; line clues with dots and a hint that is closed once; the cell shape on the empty board; joining cells.
- [ ] Generate from the drawn comb, too small said in a bubble; How it works (five cards).
- [ ] Tests, changeset.

### Task 5: Round at the end (main session)

- [ ] Visual reviews, all tests, review of the whole step, fixes, docs, progress, `main` fast-forwarded.
