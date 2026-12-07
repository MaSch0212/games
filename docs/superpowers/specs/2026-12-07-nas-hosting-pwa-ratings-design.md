# Games on the NAS: Docker image, installable offline app, level ratings

Date: 2026-12-07. Status: approved.

## Why

The games are to run as a Docker container on the owner's NAS, installable on a phone's home screen (iOS above all)
and playable offline. Players rate levels anonymously; for now only the owner reads the ratings. The backend has to
take later features (Google login, leaderboards) without a rewrite.

## Goals

- One Docker image `masch0212/games`: web app, API and SQLite database.
- Levels live in the database; every level has a permanent GUID.
- Installable PWA that keeps all server levels and works offline after the first visit.
- Anonymous 1-5 star ratings, readable only by the owner.
- CI publishes images; releases are started by hand, versioned and logged with `@questkeep/changeset`.

## Non-goals

Google login, accounts, leaderboards, progress sync between devices, showing ratings to players, adding or editing
levels without a new release.

## Anti-goals

- The app needs the network to play.
- A level update or app update loses local progress.
- A rebuild of the levels gives existing levels new GUIDs.

## Constraints

- **HTTPS is required.** Browsers only run service workers (offline, caching) on HTTPS or `localhost`. Over plain
  `http://nas:8080` the game still plays, but without offline support. The NAS needs a reverse proxy with a certificate
  (or Tailscale); the container itself speaks HTTP.
- The container is served at the root of a host name. Serving from a sub-folder, and plain static hosting without the
  backend, are dropped.
- On iOS there is no install prompt: the player uses Share, then Add to Home Screen. The installed app has its own
  storage, separate from Safari's.

## Approaches

**UI**

| Option | Trade-off |
|---|---|
| Keep plain HTML/JS, hand-write the service worker | No build step; cache versioning and growing UI state by hand |
| **SolidJS + Vite + vite-plugin-pwa** (chosen, suggested by the owner) | Needs a build step (done in the Docker build); content-hashed precaching and reactive UI come with it |
| SolidStart with server rendering | Needs a Node server beside Go; nothing here needs it |

**Level updates**

| Option | Trade-off |
|---|---|
| **One catalog hash, download everything when it changes** (chosen) | Simplest and cannot drift; the whole catalog is about 35 KB compressed |
| One hash per collection | Saves a few KB, more state |
| Change list with sequence numbers | Needs tombstones and client merging; worth it only for thousands of levels |

**Where levels come from**

| Option | Trade-off |
|---|---|
| **Files in the repo, imported into the database at startup** (chosen) | The level tools keep working; new levels arrive with a new image |
| Database is the source, with an upload API | New levels without a release; needs admin tooling and backups of the levels |

## Design

### Layout

- `web/`: SolidJS app (TypeScript), one single-page app with routes for the game list, the Sokoban overview (Levels,
  Endless, AI lab) and the game.
- `web/src/sokoban/core/`: engine, solver, classifier and generator stay plain JavaScript, because `tools/*.mjs` use
  them in Node. The canvas renderer stays imperative, wrapped in a component.
- `server/`: Go, `net/http`, SQLite through `modernc.org/sqlite` (no CGO), embedded numbered migrations.
- The port keeps the current features, look, languages (en, de) and stuck/endless web workers.

### Level GUIDs

- Each level in `tools/levels/*.json`, `tools/levels/candidates/` and the AI comparison data carries an `id` (UUID),
  assigned once and committed. The 102 generated campaign levels exist only in `levels.json` (their input is not
  committed), so `build-levels` keeps the id of a level it finds there with the same layout.
- A level whose layout is edited keeps its id. Each rating also records the hash of the layout it was given for.
- Endless levels get a UUID in the browser when generated.
- Progress saved under the old ids is not migrated (alpha notice; a new host name starts with empty storage anyway).

### Database

- `levels`: id, collection (`campaign`, `lab`, `endless`), position, layout rows, metadata (JSON), layout hash,
  active flag. Levels removed from the files are deactivated, never deleted, so ratings keep their level.
- `ratings`: id, level id, layout hash, stars, app version, created at. No IP address or other identifier.
- `meta`: catalog hash.

### API

- `GET /api/catalog/version` returns the catalog hash.
- `GET /api/catalog` returns all active campaign and lab levels plus the hash.
- `POST /api/ratings`: level id and stars. For an endless level also its rows, which are validated and stored.
- `GET /api/admin/ratings` (`Authorization: Bearer $ADMIN_TOKEN`, JSON or CSV): ratings with level layouts. Off when
  `ADMIN_TOKEN` is unset.
- `GET /api/health`.

Request bodies and level sizes are limited. There is no vote protection beyond that.

### Offline

- The service worker precaches the whole app. A new app version is applied on the next start, never in mid-level.
- The catalog is kept in IndexedDB. On start, on returning to the foreground and on reconnecting, the app compares
  hashes and replaces the catalog when they differ. The very first visit needs the server.
- Ratings given offline are queued and sent later.
- Endless mode already runs in the browser and works offline.
- Manifest, 180 px and 512 px icons, and an "Add to Home Screen" hint in iOS Safari.

### Rating

Five optional stars in the "Level complete" dialog. The vote is remembered in local storage and shown again on a
replay; clearing storage allows another vote, which is accepted.

### Image, CI and releases

- Multi-stage Dockerfile (build web, build Go, minimal runtime), port 8080, volume `/data`, health check,
  amd64 and arm64. The container runs as root (owner's decision after the first NAS setup: a non-root user needed the
  data folder's owner changed by hand, and the container only sees its own volume).
- CI on pull requests and `main`: web tests and build, solver tests, level verification, `go test`, image build. On
  `main` it then pushes `masch0212/games:edge`.
- **Release** workflow (`workflow_dispatch`, with dry run), modelled on `questkeep/changeset`: plan the version from
  `.changeset/`, write it to `package.json`, add the notes to `CHANGELOG.md` (the package only produces the notes),
  commit, tag `vX.Y.Z`, push `X.Y.Z` and `latest`, create the GitHub release.
- Repository secrets, set by the owner: `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`.
- `AGENTS.md` asks for a changeset with every change players notice. `README.md` describes running the container.

## Stages

Each leaves a working app and gets its own implementation plan.

1. Port the frontend to SolidJS and Vite, no behaviour change. Then, separately: endless levels are generated by several web workers
   in parallel (large sizes currently take seconds and can miss the wanted difficulty).
2. GUIDs, Go server, levels from the database.
3. PWA and offline.
4. Ratings and export.
5. Docker image, CI, Release workflow.

## Later (after the five stages)

Generator, classifier and solver in Go, compiled to WASM. Not decided: first benchmark a Go port of the search core
(JavaScript, native Go, Go WASM) on the same levels.

## Left to the builder

File structure inside `web/` and `server/`, test tooling, migration mechanism, icon artwork, exact limits.
