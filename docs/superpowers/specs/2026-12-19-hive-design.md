# Hive: a hex logic puzzle (design)

Status: draft for approval, 2026-12-19.

## Intent

A third game with levels, beside Sokoban and Bubbles: a calm deduction puzzle on a honeycomb. Every cell under a wax
cap is either **honey** or **empty comb**; clues on the board say how many honey cells lie around a cell or along a
line, and the player uncovers the whole comb without guessing. It is a game in the genre of Hexcells (the rules work as
the owner described them), with its own name, theme and art: nothing of the original's name, palette or look.

It gets everything the other games have (`docs/game-frame.md`): campaign with introductory levels per feature, daily
and holiday levels made by the server, endless mode, Workshop with an editor and shared levels, synced progress, daily
results, a leaderboard, achievements, holiday decorations, sounds, Pim. It ships as Beta (`"beta": true`).

## Goals

- Rules exactly as below; every level can be solved by deduction alone, never a guess.
- Levels up to 33 columns × 17 rows; a full-size Master level generated in under a minute on one core (Node).
- Feels good on PC (mouse) and touch, including large zoomed boards.
- A level in progress survives leaving it and closing the app.
- Teaches each feature on its own, with help cards and a few easy levels, before mixing them; the campaign ends with
  levels that use everything.

## Non-goals

- No undo (a cap is only ever opened correctly), no tips. A timer shows how long a level has taken (see Stars and
  badges); there is no Optimal badge (no fewest moves to aim for), Swift takes its place.
- No score modes (no Zen or Rush equivalent).
- The in-progress state of a level is kept on the device only, never synced.

## Anti-goals

- A level that needs a guess, anywhere. That is a broken level, whatever else is good about it.
- Looking like Hexcells: no orange/blue/black palette, no copy of its clue styling or name.
- A clue the player cannot tell apart at a glance (which line a line clue means, whether a number is `{}`, `-` or plain).

## Rules

Cells are flat-topped hexagons in columns (as in the owner's sketch), odd columns shifted half a cell down. A board is
up to 33 × 17 positions; a position holds a cell or nothing (a gap). Gaps inside the board are holes.

Each cell is **honey** or **empty**, and starts **capped** (hidden) or **open**. A level may open a few cells at the
start. The player opens capped cells: primary (left click, or tap in honey mode) says "honey", secondary (right click,
or tap in empty mode) says "empty". A right guess opens the cell; a wrong one counts a **mistake**, shakes the cell and
leaves it capped. The level is won when every cell is open, honey and empty alike (the owner: "unveil the whole map").
The play screen shows the mistakes, the caps still left (owner's ask) and, our call, the honey still capped: the
solver may use that total in the endgame, so the player must see it.

Clues (each one is part of the level, placed by the generator or the author):

1. **Empty cell**: always shows a clue (owner: "a black hexagon always has a number"), never nothing: how many of its six neighbours are honey. Variants: plain `n`; `{n}` the honey neighbours
   form one unbroken run around the ring; `-n-` they do not (n ≥ 2); `?` the number is hidden (the cell tells nothing).
   A neighbour position without a cell breaks a run (the ring is the six positions). The run marks are optional per
   clue (a plain `2` says nothing about touching); thinning may drop a mark or turn a count into `?`, never remove it.
2. **Honey cell**: may show how many honey cells lie within two steps (the 18 positions around it, itself excluded). No
   `{}` or `-` variants.
3. **Line clue**: belongs to the first cell of the line it counts and is drawn just outside one of that cell's three
   **top edges** (owner: so the numbers stay readable, never upside down), rotated towards that edge: on the top edge
   it counts the column downwards, on the upper-left edge the line down-right, on the upper-right edge the line
   down-left. The position beyond that edge must be a gap (outside the comb or a hole). It counts the honey cells from
   its cell (included) to the end of the board along that direction; gaps on the way do not stop it. So a clue at a
   hole counts only the cells beyond the hole, and on one line an outer clue includes everything an inner one counts
   (owner's example: an edge `5` and a hole `1` further along mean 4 honey cells between them). Clues are drawn in
   the margin around the grid where needed, so a level with line clues is still up to 33 × 17 cells. Variants `{n}`
   (the honey cells of the stretch are consecutive in the order of its cells, gaps skipped) and `-n-` (not
   consecutive, n ≥ 2), optional per clue as on cells. No `?` on lines.

### Stars and badges

A win gets 1 to 3 stars by its mistakes: each level stores `stars: [twoMax, threeMax]`, the most mistakes for two and
for three stars. Lines come from size and difficulty (builder's call, as a function in `core/`): small Easy levels
`[1, 0]` (three stars only without a mistake), a full-size Master about `[8, 3]`. **Flawless**: a win without a
mistake (it always has three stars). A restart is a fresh attempt (mistakes back to 0, caps back, timer back to 0).

**Swift** (Hive's second badge, in Optimal's place; owner, 2026-12-19): a win without a mistake within the level's par
time. Generous by design: a calm first solve should usually earn it, nobody should replay a level for it.

- The timer starts with the first reveal (owner: a player who can remember a hard level has earned it) and is shown
  small in the HUD.
- A pause button stops it and blurs the board; while paused the board, its overlays and the held hints are hidden, so
  a pause gives no free thinking time. The game also pauses itself when the tab is hidden or the window loses focus.
- A level resumed from its save shows its time so far and opens paused; the player resumes it.
- A replay starts a fresh timer and can earn Swift again.
- Par (owner: by how hard each move is to see, not a flat rate): a good player's time, simulated from the solver's
  steps, × 1.5. Per step: clicking (about 0.5 s per cell it opens), finding it (a few seconds, more when it is away
  from the last move or the board has many open clues) and thinking by kind (one clue 2-3 s, two or three clues
  together 8-12 s, a trial 20-40 s by its chain, a nested trial about a minute). A full-size Master lands near 15
  minutes. The owner calibrates the numbers: the play screen logs each reveal's time and its solver step, and the
  owner's own play fits them. Later, real play can loosen par (the time three players in four beat on their first
  clean solve of a daily), never tighten it.

### Difficulty

Easy, Medium, Hard, Expert, Master, from the classifier (below), as in the other games.

## Approaches

1. **Solver, classifier, generator** (chosen: A).
   - A. One solver that deduces like a player, in rising steps (a clue alone; two overlapping clues compared; "if this
     cell were honey, what breaks?" one step deep, then deeper). The deepest step a level needs, and how often, gives
     its difficulty; the same solver proves no guess is ever needed. The generator draws a layout, solves until stuck,
     adds the clue that unblocks it best, repeats, then drops clues that are not needed until the target difficulty.
   - B. An exact search for uniqueness plus a separate player-like rater: two engines, slower at full size, and it
     accepts unique levels that still need a guess, which then have to be filtered. Rejected.
2. **Drawing** (chosen: canvas, as Bubbles' renderer): up to 561 cells, smooth pinch, zoom and pan, overlays and Pim.
   SVG was the alternative (simpler hit-tests, slow at full size while zooming).
3. **Campaign** (chosen: all generated, tutorial levels too, limited to the features introduced so far, assembled and
   curated by a build script like `tools/bubbles/build-levels.mjs`). Hand-drawn intro levels were the alternative.
4. **Level polish** (owner's call): after the generator works, run a loop of 4 rounds with Opus subagents that play
   and judge generated levels and improve the generator, as was done for Bubbles (`docs/bubbles-generator.md`),
   with several reviewers of different views per round where useful (e.g. "is it fun to solve", "does it teach the
   feature", "does it look like a honeycomb and not noise"). Findings and measurements go in `docs/hive-generator.md`.

## The core (`web/src/hive/core/`, plain JavaScript)

Stays plain JavaScript like the other games' cores: `tools/hive/*.mjs` and the server import it without a build.

- `grid.js`: positions, neighbours, the 18 within two steps, the six line directions, the stretch a line clue counts.
  Cells indexed 0..n-1; sets as bitsets (`Uint32Array`) for speed.
- `rules.js`: the level format (below), checking a guess, win, what a clue covers, run/not-run tests.
- `solver.js`: constraints from the clues over the capped cells. Steps:
  1. **Single**: a clue's remaining count is 0 or equals its unknowns; then for `{}`/`-`, the placements of the
     remaining honey that keep the run condition; a cell honey (or empty) in all of them is decided.
  2. **Pairs**: for two clues sharing unknowns, the joint placements (subset/overlap counting, plus run conditions)
     decide cells. Includes the global count of honey still capped once few cells remain.
  3. **Trial**: assume a cell honey (or empty), propagate with steps 1-2; a contradiction decides the other way.
     Depth 1, then nested to depth 2 for Master.
  It returns whether the level is solved without a guess and a trace: per decided cell the lowest step that decided
  it and how many cells were open to deduce at that moment (few choices = harder).
- `classify.js`: difficulty from the trace (the share and count of step-2 and step-3 decisions, trial depth, how
  narrow the frontier got, board size). Thresholds set against the polish rounds.
- `generator.js`: given size, shape style, difficulty and the allowed features (with weights):
  1. Shape: a comb outline (blobs, rings, symmetric shapes, with holes for hole clues), never noise.
  2. Honey: about 35-50 % honey, clustered enough for `{}` and `-` to say something.
  3. Candidate clues: every empty cell's count (and its variant), honey cells' radius counts, line clues at every
     free end and hole of every line, each with its variant; `?` on some empty cells.
  4. Grow: open a few start cells; solve; when stuck, add the candidate clue that decides most cells (ties random,
     weighted by the wanted features), repeat until solved.
  5. Thin: drop clues (and start cells) in random order while the level stays solvable and not easier than wanted;
     stop at the target difficulty. Incremental: the solver resumes from the last stuck state instead of restarting.
  Target: Master 33 × 17 in under 60 s on one core, Easy to Hard in a few seconds; `tools/hive/bench.mjs` measures.
- `features.js`: the features (neighbour count, `{}`/`-` on cells, `?`, honey radius count, line clue, `{}`/`-` on
  lines, hole line clues) and the campaign's chapters.
- `endless-gen.js`, `server.js` (daily and holiday levels, as Bubbles'), `check.js` (the editor's check).

### Level format

JSON, compact like the other games: `{ id, w, h, rows: string[], lines: [[x, y, dir, n, mod]], stars: [a, b], tier }`
where each row has one character per position: gap, honey/empty × capped/open, and the clue flags of the cell
(builder's choice of letters, documented in `rules.js`). `mod` is plain, `{}` or `-`. The id is permanent once
shipped (as in the other games).

## The game (`web/src/hive/`)

Pages as in Bubbles: hub (`/hive`: Levels, Challenges with Daily | Holidays, Endless, Workshop), the game
(`/hive/level/:n`, `/hive/daily/:date`, `/hive/holiday/:id`, `/hive/endless/:id`, `/hive/mine/:id`,
`/hive/shared/:id`), the editor (`/hive/editor/:id?`).

### Look

Warm honeycomb: wax caps (pale beeswax, a little sheen), honey cells amber and glossy, empty comb dark wood-brown with
a light number, on a soft dark-honey background. Clue marks: `{n}` and `-n-` drawn as small curly braces and dashes
around the number in the board's own font, large enough to read zoomed out; line clues as a number on a small
hexagon-edge tab pointing into its line. Accessible contrast in light and dark theme; colour is never the only signal
(honey cells also have a drop glyph or texture).

### Controls

- PC: left click on a cap = honey, right click = empty (no context menu on the board). Mouse wheel zooms on boards
  larger than the view; middle-drag or Shift-drag pans.
- Touch: a toggle (honey | empty) beside the board sets what a tap does; a tap held too long, or moved past a few
  pixels, is no tap. Pinch zooms; one-finger drag pans when zoomed, and a pan never opens a cap.
- Hints: a click/tap on a honey cell's number toggles its radius overlay (a faint light wash over the 18 positions);
  on a line clue, its stretch. Holding the press shows it while held and hides it on release. Several can be on.
- Keyboard (builder's call): Space or Tab swaps the touch toggle; R restarts.

### Progress and state

- `state/save.ts` as Bubbles': `{ best, flawless, swift, onTime, seen }` with `best` = fewest mistakes of a win. Zero is a
  valid best, so the server's progress check (which accepts moves ≥ 1) learns that this game's best may be 0.
- `state/progress.ts`: the cells opened and the mistakes per level in play, on the device, written after every move,
  cleared on a win or restart. The hub marks levels in progress. The saved state carries a hash of the level's layout
  and is dropped when the level changed (Beta may regenerate levels).
- Achievements, sync, Workshop (`state/mine.ts`, shared levels), Endless list and daily/holiday lists as Bubbles'.

### Help and introduction

Each feature has a help card with a small animated example board (as Bubbles' tutorial scenes), shown at the first
level that has it and from the Help button. Cards: the basics (open, honey vs. empty, mistakes); neighbour counts;
`{}` and `-` around a cell (with a run broken by a gap); `?`; the honey radius count (the overlay shown); line clues
(which edge a clue faces, gaps do not stop it); `{}` and `-` on a line; line clues in holes and how they add up along
a line (the owner's 5 and 1 example); the controls for the device in use (mouse or touch).

### Campaign

The chapters below (about 70 levels), then the generated tail (above, Leaderboard), Hard to Master in mixed order.
The full campaign is built only after the owner signs off the generator (after the polish rounds), so it is not
regenerated. Chapters (each: a help card, 2-3 tiny tutorial levels that need only that feature, then Easy up to
Hard/Expert with what came before):

1. Basics: neighbour counts, open start cells.
2. Honey counts (radius 2).
3. Line clues from the edge.
4. Together and apart on cells (`{}`, `-`).
5. Hidden counts (`?`).
6. Together and apart on lines.
7. Line clues in holes.
8. Challenge: Hard to Master, every level mixing several features, a few using all of them, the last ones full size.

### Daily, holidays, endless, Workshop

- Daily: one level a day from the server; a week has a theme (a set of features, every week different from the last
  four), Monday Medium up to Sunday Master and the biggest board. The week is shown as seven cells of a comb that fill
  with honey as they are won. Results rank by fewest mistakes, then by time (our call, now that there is a timer).
- Holidays: Sokoban's holidays, counts, opening days and difficulty split; the server makes them a month ahead.
- Endless: a web worker generates a level of a chosen size, difficulty and features; kept on the device.
- Editor: draw cells and gaps, set honey/empty and open/capped, set clues (cell variants, radius count, line clues
  placed on gaps with a direction); checked in a worker (solvable without a guess, difficulty, star lines); Generate
  fills the drawn shape; shared as in the other games (`/api/hive/levels/...`, collection `hive-community`).

### Leaderboard

Owner (2026-12-19, changed from 8/4/8: the two games are about as hard): **as Sokoban, 12 per tier step, 6 per star,
12 per badge** (Flawless and Swift). Daily at half. The whole campaign done perfectly is worth as much as Sokoban's (710
levels today: 12 × 2301 tier steps + 42 × 710 = 57,432 points). At 12 × tier + 42 per level that takes about 710 Hive
levels at Sokoban's mix of tiers:
the chapters below, then a long generated tail like Sokoban's, sized by the build script to hit the total.

### Achievements

As Bubbles' (campaign, stars, Master, Flawless, endless, daily, holiday, the four Workshop ones), plus Hive's own
(builder's call, ids `hive.<name>`, fixed goals): cells opened, honey found, flawless in a row, a full-size level won,
a level won without ever looking at a hint overlay.

### Pim

Pim stands at the board's lower corner (in screen space, not zoomed) in a beekeeper's veil over the holiday outfit,
holding a smoker. A bee flies from Pim to each cell the player opens correctly; Pim flinches at a mistake, puffs the
smoker while idle and bounces at a win. With reduced motion, Pim is still.

### Holidays

The board's holiday art as in Bubbles' `festive.js`: snow on the caps at Christmas, painted eggs among the cells at
Easter, pumpkins at Halloween, and so on; only the looks change.

### Sound

Per `docs/audio.md`: existing sounds at other pitches where they fit (opening a honey cell, an empty cell, a mistake,
toggling a hint, the win); every event has its line in `web/src/hive/game/sounds.ts` and its test.

## Server

As `docs/game-frame.md` lists it: `games.Hive` (collections `hive-campaign`, `hive-daily`, `hive-holiday`,
`hive-community`, not Scored, best may be 0, SeenPrefix `hive-`), `server/internal/daily/hive.go` and the bundle
`hive.js` from `tools/build-daily.mjs`, endpoints `/api/hive/...`, `server/internal/leaderboard/hive.go`, the
leaderboard text, the campaign file `server/internal/catalog/data/hive.json`, devseed players.

## Delivery order

Each step is playable and committed before the next (with a changeset where players notice it):

1. Core: grid, rules, solver, classifier, generator, bench (Master full size < 60 s), tests.
2. Play screen: renderer, controls, overlays, mistakes, saved state, help cards, sounds, Pim.
3. Campaign build script and a small sample campaign, then the 4 polish rounds with subagents; the owner signs off
   the generator; only then the full campaign is built.
4. Hub, Endless, daily and holidays (server), leaderboard, achievements, Workshop and editor, holiday art.
5. README section, `docs/game-frame.md` column, `games.json` entry (Beta), cover.

## Left to the builder

Letters of the level format, the exact star-line formula and classifier thresholds (set during the polish rounds),
the comb shapes, colours within the look above, achievement list details, keyboard shortcuts.
