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

- **Levels**: the next level to play on top, below it all levels grouped by difficulty (Easy to Master). A level unlocks when every level before it (in play order) is completed.
- **Endless**: randomly generated levels in your browser (a web worker, `endless-worker.js`), newest first, loaded lazily so the list can grow long, with all generated levels kept for replaying. "New level" prefers hard to master levels with the occasional easy or medium one. "Customize" sets size, difficulty and required features. Levels are stored in `localStorage` (the newest 1500 are kept) and each one is verified solvable before you get it.

The game itself is `play.html?l=<level number>` or `play.html?e=<endless id>`.

Besides pushing boxes onto targets, levels can use special tiles:

| Tile | Behaviour |
|------|-----------|
| Coloured boxes and targets | A box only counts on a target of its own colour |
| Holes | Push a box in to fill it. You can't cross an open hole |
| Ice | You and pushed boxes slide until something blocks the way |
| One-way arrows | Can only be entered and left in the arrow's direction |
| Plates and doors | A door is open while a box or you stand on the plate of the same colour |
| Teleporters | Ending a move on one sends you to its twin |

Stuck detection: after every move the game checks whether the level can still be solved (dead corners instantly, everything else by a full search in a web worker, `stuck-worker.js`) and warns with an "Undo to safe point" button. It only warns when the search has proven there is no solution. A plain web worker needs no HTTPS, but the page must be served over HTTP, not opened as a file.

Stars: 3 for finishing within about 20% of the optimal number of moves, 2 within about 60%, otherwise 1.
A level solved with 3 stars and without using undo (restarting is allowed) also earns a gold "Flawless" badge.
Every level shows a difficulty (Easy to Master) computed by the classifier.

### Level pipeline

The rules live in `games/sokoban/engine.js`; generator, verifier and classifier live next to it because the browser's endless mode uses them too (`endless-gen.js`). The `tools/*.mjs` scripts re-export them for Node. Rules, solver and tools are shared, so the solver and the game can never disagree.

| Tool | What it does |
|------|--------------|
| `games/sokoban/generator.js` | Carves a random room, scrambles it backwards from the solved state, and adds special tiles |
| `games/sokoban/analyze.js` | Verifier: breadth-first search for the shortest solution (stored as `par` in the code, shown to players as "best possible") |
| `games/sokoban/classify.js` | Classifier: score 0-100 from how obvious the solution is (a greedy, human-like search) plus full search effort, pushes, boxes and mechanics used, then a label |
| `tools/generate.mjs` | Runs generator + verifier, keeps only solvable levels whose special tiles are really needed |
| `tools/intros.mjs` | Hand-built introduction levels (3 per mechanic and for the basics); `node tools/check-intros.mjs` checks them |
| `tools/build-levels.mjs` | Builds `games/sokoban/levels.json`: per chapter the hand-built intros, then ~14 generated levels using only the new and earlier mechanics, getting steadily harder (capped at Hard); the rest follows by difficulty |
| `tools/verify.mjs` | Re-checks every level in `levels.json` |

```powershell
node tools/generate.mjs --seed 9 --count 200   # writes tools/out/gen-9.json (run several seeds in parallel)
node tools/build-levels.mjs --cap 450          # rebuilds games/sokoban/levels.json
node tools/verify.mjs                          # sanity check
```

Hand-made levels live in `tools/handmade.mjs` and `tools/intros.mjs` (text format described at the top of `engine.js`).
Difficulty thresholds are in `tools/classify.mjs`; after changing them, rerun `build-levels` (no regeneration needed).

## Icons

Icons come from [Lucide](https://lucide.dev) (ISC license, see `shared/icons-LICENSE.txt`) and are bundled in the sprite `shared/icons.svg`, so nothing is loaded from the internet.
Use one with `<svg class="i"><use href="../../shared/icons.svg#undo-2"/></svg>`. To add an icon, copy its `<symbol>` contents from the Lucide SVG into the sprite with the same attributes as the existing entries. The `icon` field in `games.json` is a sprite id.

## Languages

The UI is available in English and German and follows the browser language automatically. Add `?lang=de` or `?lang=en` to a URL to force one (it is remembered). Texts live in `games/sokoban/strings.js` and in `index.html`; the helper is `shared/i18n.js`. Game descriptions in `games.json` can carry an optional `i18n` block per language.
