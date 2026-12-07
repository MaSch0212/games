# Games

A collection of small browser games, written in plain HTML, CSS and JavaScript.
No build step and no dependencies: serve the folder with any static web server.

## Games

| Game | Folder |
|------|--------|
| Sokoban | `games/sokoban/` |

## Running locally

ES modules and `fetch` need HTTP, so don't open the files via `file://`.

```powershell
npx serve .
# or
python -m http.server 8080
```

Then open <http://localhost:8080>.

## Hosting on a NAS

Copy or `git clone` this folder into your NAS web root (Synology Web Station,
nginx, Caddy, Apache, ...) and point the server at it. Everything uses relative
paths, so it also works from a sub-folder like `https://nas.local/games/`.

## Adding a game

1. Create `games/<name>/` with an `index.html` (link back with `<a href="../../">`).
2. Add an entry to `games.json`:
   ```json
   { "id": "name", "title": "Name", "description": "One line.", "i18n": { "de": { "description": "Eine Zeile." } }, "path": "games/name/", "icon": "gamepad-2" }
   ```

## Sokoban

Clicking Sokoban opens the overview (`games/sokoban/index.html`) with two tabs:

- **Levels**: the next level to play on top, below it all levels as one grid in play order. A level unlocks when every level before it is completed. Each level shows its difficulty (Easy to Master) when you play it.
- **Endless**: randomly generated levels in your browser (a web worker, `endless-worker.js`), newest first, loaded lazily so the list can grow long, with all generated levels kept for replaying. "New level" prefers hard to master levels with the occasional easy or medium one. "Customize" sets size, difficulty and required features. Levels are stored in `localStorage` (the newest 1500 are kept); each one is solvable by construction and verified before you get it.

The game itself is `play.html#l=<level number>` or `play.html#e=<endless id>` (after the `#`, so it survives servers that redirect `play.html` to `play`).

Besides pushing boxes onto targets, levels can use special tiles:

| Tile | Behaviour |
|------|-----------|
| Coloured boxes and targets | A box only counts on a target of its own colour |
| Holes | Push a box in to fill it. You can't cross an open hole |
| Ice | You and pushed boxes slide until something blocks the way |
| One-way arrows | Can only be entered and left in the arrow's direction |
| Plates and doors | A door is open while a box or you stand on the plate of the same colour |
| Teleporters | Ending a move on one sends you to its twin |

Stuck detection: after every move the game checks whether the level can still be solved (a short search right away, which settles most positions, otherwise a longer one in a web worker, `stuck-worker.js`) and warns with an "Undo to safe point" button. It only warns when the search has proven there is no solution. A plain web worker needs no HTTPS, but the page must be served over HTTP, not opened as a file.

Stars: 3 for finishing within about 20% of the optimal number of moves, 2 within about 60%, otherwise 1.
A level solved with 3 stars and without using undo (restarting is allowed) also earns a gold "Flawless" badge.
Every level shows a difficulty (Easy to Master) computed by the classifier.

### Campaign

The first 98 levels are designed by hand, chapter by chapter: Basics, Colours, Ice, Arrows, Teleporters, Holes, Doors (each starts with a few easy levels that teach the new tile and ends on Hard to Expert) and a Finale that combines everything up to Master. They live in `tools/levels/`, one JSON file per chapter; `tools/levels/DESIGN.md` describes the format and what a good level looks like. A new feature is only introduced once its predecessor's chapter (10 to 14 levels) is done. After them come 102 generated levels, Hard to Master in mixed order.

### Level pipeline

The rules live in `web/src/sokoban/core/engine.js`. Solver, classifier and generator live next to it because the browser uses them too (stuck detection and endless mode); the `tools/*.mjs` scripts use the same modules in Node.

| File | What it does |
|------|--------------|
| `web/src/sokoban/core/fast.js` | Search core. Searches push by push instead of step by step, never stores positions that are provably lost (boxes that cannot reach a target, frozen boxes), and keeps positions in typed arrays |
| `web/src/sokoban/core/solver.js` | Entry points: fewest moves, fewest pushes, or "can this still be solved?" |
| `web/src/sokoban/core/analyze.js` | Verifier (`solve`: the shortest solution, stored as `par` and shown to players as "best possible"; every solution is replayed in the engine) and the measurements for the classifier (`measure`) |
| `web/src/sokoban/core/classify.js` | Classifier: score 0-100 from how long the plan is (box sessions, pushes), how many detour pushes it needs (parking boxes, moving them out of the way), how far a greedy player gets, how easy it is to lose without noticing, and the mechanics used. Not from the size of the search space |
| `web/src/sokoban/core/generator.js` | Generator: carves a room, places tiles and boxes, explores every position the boxes can be pushed into and puts the targets where the solution is long and tricky. Solvable by construction |
| `web/src/sokoban/core/endless-gen.js` | Generates a level for a wanted size, difficulty and feature set (endless mode and `tools/generate.mjs`) |
| `tools/lab.mjs` | Workbench for hand-made levels: checks a level file and proposes target or start positions for a room |
| `tools/generate.mjs` | Writes generated, rated levels to `tools/out/` |
| `tools/build-levels.mjs` | Builds `web/public/data/levels.json`: the hand-built levels in order, then the generated ones in mixed order |
| `tools/verify.mjs` | Re-checks every level in `levels.json` |
| `tools/test/solver.test.mjs` | Compares the fast solver with a simple reference solver on the shipped levels and on thousands of random ones |

```powershell
node tools/lab.mjs check tools/levels/03-ice.json --show --solution   # check hand-built levels
node tools/generate.mjs --seed 1 --count 50    # writes tools/out/gen-1.json (about a minute; run several seeds)
node tools/build-levels.mjs                    # rebuilds web/public/data/levels.json
node tools/verify.mjs                          # sanity check
node tools/test/solver.test.mjs                # after touching engine.js or fast.js
```

Difficulty weights and thresholds are in `web/src/sokoban/core/classify.js`; after changing them, rerun `build-levels`.

## Icons

Icons come from [Lucide](https://lucide.dev) (ISC license, see `shared/icons-LICENSE.txt`) and are bundled in the sprite `shared/icons.svg`, so nothing is loaded from the internet.
Use one with `<svg class="i"><use href="../../shared/icons.svg#undo-2"/></svg>`. To add an icon, copy its `<symbol>` contents from the Lucide SVG into the sprite with the same attributes as the existing entries. The `icon` field in `games.json` is a sprite id.

## Languages

The UI is available in English and German and follows the browser language automatically. Add `?lang=de` or `?lang=en` to a URL to force one (it is remembered). Texts live in `games/sokoban/strings.js` and in `index.html`; the helper is `shared/i18n.js`. Game descriptions in `games.json` can carry an optional `i18n` block per language.
