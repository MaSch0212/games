# Games

A collection of small browser games, built as one [SolidJS](https://www.solidjs.com) app with Vite.

## Games

| Game | Folder |
|------|--------|
| Sokoban | `web/src/sokoban/` |

## Running locally

Node and pnpm as pinned in `mise.toml` (`mise install`).

```powershell
pnpm install
pnpm server     # the Go server on :8080, database in .data/, serves dist/ if built
pnpm dev        # http://localhost:5173, passes /api to the server
pnpm check      # typecheck, tests, level checks, Go tests, build
```

## Hosting

The Docker image `masch0212/games` (amd64 and arm64) holds the app and the server. As a Compose file:

```yaml
services:
  games:
    image: masch0212/games:latest
    restart: unless-stopped
    ports:
      - "8080:8080"
    volumes:
      - games-data:/data # the SQLite database: levels and ratings
    environment:
      ADMIN_TOKEN: ${ADMIN_TOKEN} # a long random text; leave empty to switch the export off
volumes:
  games-data:
```

- Serve it at the root of a host name (not in a sub-folder), behind HTTPS (see below).
- A named volume or a folder of the NAS mounted to `/data` works as is: the container runs as `root`.
- Back up by stopping the container and copying `/data`. Update with `docker compose pull` and `docker compose up -d`.
- `latest` is the newest release, `X.Y.Z` a particular one, `edge` the current state of `main`.

The levels are embedded in the server from `server/internal/catalog/data/` and imported at every start. Besides
`ADMIN_TOKEN` the server reads `PORT` (8080), `DATA_DIR` (`/data`) and `WEB_DIR` (`web`, the built app).

### Ratings

After solving a level, players can give it one to five stars. The votes are anonymous: the server stores the level,
the layout that was played, the stars, the app version and the time. A vote given offline is sent later.

Set `ADMIN_TOKEN` to download them (without it the address does not exist). Add `?format=csv` for a spreadsheet:

```powershell
curl.exe -H "Authorization: Bearer $env:ADMIN_TOKEN" "https://games.example.com/api/admin/ratings?format=csv" -o ratings.csv
```

### Installing and offline play

The app can be put on the home screen (iOS: Share, then "Add to Home Screen") and then plays without a network. It
keeps the app and all levels on the device, looks for new levels when it starts or comes back to the front, and downloads a
new app version in the background: the overview then offers "Reload", and otherwise the next start uses it.

**This needs HTTPS.** Browsers run service workers only on HTTPS or `localhost`; over plain `http://nas:8080` the
game plays but cannot be used offline. Put a reverse proxy with a certificate (or Tailscale) in front of the server.

The icons in `web/public/` are drawn by `node tools/make-icons.mjs`.

## Adding a game

1. Add the pages under `web/src/<name>/` and their routes in `web/src/App.tsx`.
2. Add an entry to `web/public/games.json`:
   ```json
   { "id": "name", "title": "Name", "description": "One line.", "i18n": { "de": { "description": "Eine Zeile." } }, "path": "/name", "icon": "gamepad-2" }
   ```

## Sokoban

Clicking Sokoban opens the overview (`/sokoban`) with two tabs (and a temporary AI lab tab):

- **Levels**: the next level to play on top, below it all levels as one grid in play order. A level can be played once the level before it is completed (or when it was completed itself), so levels added in the middle of the campaign never lock levels a player already reached. Each level shows its difficulty (Easy to Master) when you play it.
- **Endless**: randomly generated levels in your browser (a web worker, `endless-worker.js`), newest first, loaded lazily so the list can grow long, with all generated levels kept for replaying. "New level" prefers hard to master levels with the occasional easy or medium one. "Customize" sets size, difficulty and required features. Levels are stored in `localStorage` (the newest 1500 are kept); each one is solvable by construction and verified before you get it.

The game itself is `/sokoban/level/<number>`, `/sokoban/endless/<id>` or `/sokoban/lab/<id>`.

Besides pushing boxes onto targets, levels can use special tiles:

| Tile | Behaviour |
|------|-----------|
| Coloured boxes and targets | A box only counts on a target of its own colour |
| Holes | Push a box in to fill it. You can't cross an open hole |
| Ice | You and pushed boxes slide until something blocks the way |
| One-way arrows | Can only be entered and left in the arrow's direction |
| Plates and doors | A door is open while a box or you stand on the plate of the same colour |
| Teleporters | Ending a move on one sends you to its twin |
| Fences | You can cross them, boxes cannot |
| Sticky targets | A box pushed onto one is glued there for good |
| Lasers | You cannot step into a beam; boxes block it |
| Inverted doors | Open only while nothing holds their plates |
| All-plate doors | Open only while every plate of their colour is held |
| Paint | A box pushed onto a paint splash takes its colour |
| Keys and locks | Walk onto a key to pick it up; a lock opens for good when you walk into it carrying a key |
| Exit | With all boxes home, walk onto the exit to finish |

Stuck detection: after every move the game checks whether the level can still be solved (a short search right away, which settles most positions, otherwise a longer one in a web worker, `workers/stuck-worker.js`) and warns with an "Undo to safe point" button. It only warns when the search has proven there is no solution. A plain web worker needs no HTTPS.

Stars: 3 for finishing within about 20% of the optimal number of moves, 2 within about 60%, otherwise 1.
A level solved with 3 stars and without using undo (restarting is allowed) also earns a gold "Flawless" badge.
Every level shows a difficulty (Easy to Master) computed by the classifier.

### Campaign

The first 196 levels are designed by hand, chapter by chapter: Basics, Colours, Ice, Arrows, Teleporters, Holes, Doors, Fences, Sticky targets, Lasers, Door tricks, Paint, Keys and locks, Exits (each starts with a few easy levels that teach the new tile and ends on Hard to Expert) and a Finale that combines them, up to Master. They live in `tools/levels/`, one JSON file per chapter; `tools/levels/DESIGN.md` describes the format and what a good level looks like. A new feature is only introduced once its predecessor's chapter (10 to 14 levels) is done. After them come 173 generated levels, Hard to Master in mixed order; newly added ones are spread between those already shipped.

### Level pipeline

The rules live in `web/src/sokoban/core/engine.js`. Solver, classifier and generator live next to it (plain JavaScript) because the browser uses them too (stuck detection and endless mode); the `tools/*.mjs` scripts use the same modules in Node.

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
| `tools/build-levels.mjs` | Builds `server/internal/catalog/data/levels.json`: the hand-built levels in order, then the generated ones in mixed order |
| `tools/verify.mjs` | Re-checks every level in `levels.json` |
| `tools/test/solver.test.mjs` | Compares the fast solver with a simple reference solver on the shipped levels and on thousands of random ones |
| `tools/test/generate.test.mjs` | Compares the generator's shortcuts (`proposeGoals`, `generateLevel`) with the straightforward versions |
| `tools/bench.mjs` | Benchmark: times solving, classifying, stuck checks and generating on a fixed workload and prints a fingerprint of the results, which a speed-up must leave unchanged |

```powershell
node tools/lab.mjs check tools/levels/03-ice.json --show --solution   # check hand-built levels
node tools/generate.mjs --seed 1 --count 50    # writes tools/out/gen-1.json (about a minute; run several seeds; --only fence,laser for just those features)
node tools/build-levels.mjs                    # rebuilds server/internal/catalog/data/levels.json
node tools/verify.mjs                          # sanity check
node tools/test/solver.test.mjs                # after touching engine.js or fast.js
node tools/bench.mjs                           # before and after a change meant to make the core faster
```

Difficulty weights and thresholds are in `web/src/sokoban/core/classify.js`; after changing them, rerun `build-levels`.

The core stays plain JavaScript on purpose: a port of `fast.js` to Go compiled to WebAssembly gave the same results but ran about 1.8x slower than the JavaScript (see the commit "Experiment: the search core in Go, compiled to WebAssembly").

## Icons

Icons come from [Lucide](https://lucide.dev) (ISC license, see `web/public/icons-LICENSE.txt`) and are bundled in the sprite `web/public/icons.svg`, so nothing is loaded from the internet.
Use one with `<Icon name="undo-2" />`. To add an icon, copy its `<symbol>` contents from the Lucide SVG into the sprite with the same attributes as the existing entries. The `icon` field in `games.json` is a sprite id.

## Languages

The UI is available in English and German and follows the browser language automatically. Add `?lang=de` or `?lang=en` to a URL to force one (it is remembered). Texts live in `web/src/sokoban/strings.ts` and `web/src/home/HomePage.tsx`; the helper is `web/src/shared/i18n.ts`. Game descriptions in `games.json` can carry an optional `i18n` block per language.
