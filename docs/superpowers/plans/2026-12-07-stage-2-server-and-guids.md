# Stage 2: Level GUIDs and Go Server Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every level has a permanent GUID, and a Go server holds the levels in SQLite, serves them over an API and
serves the app.

**Architecture:** The level tools write the shipped JSON into `server/internal/catalog/data/`, which the server embeds
and imports into SQLite at every start. The app loads one catalog document from `/api/catalog`.

**Tech Stack:** Go 1.27, `net/http`, `modernc.org/sqlite` (no CGO), embedded numbered SQL migrations.

**Spec:** `docs/superpowers/specs/2026-12-07-nas-hosting-pwa-ratings-design.md` (stage 2)

## Global Constraints

- A rebuild of the levels never gives an existing level a new GUID.
- Levels removed from the files are deactivated, never deleted.
- `CGO_ENABLED=0` builds; Go module `github.com/MaSch0212/games/server` in `server/`.
- Environment: `PORT` (default `8080`), `DATA_DIR` (default `/data`, database `games.db`), `WEB_DIR` (default `web`).
- Progress under old ids is not migrated.

## Review Focus

1. Restart on an existing database: no duplicates, version unchanged when the files are unchanged (Task 2).
2. A level removed or edited in the files: removed one leaves the catalog but stays in the table; edited one keeps its
   id and changes the version (Task 2).
3. Deep link reload on the server (`/sokoban/level/3`) serves the app; an unknown `/api/...` path is a 404, not HTML;
   no path escapes `WEB_DIR` (Task 3).
4. Server unreachable: the app shows the load error, no blank page (Task 4).
5. Endless entries stored with the old `e<n>` ids still open after the change (Task 4).

---

### Task 1: GUIDs in the level data

**Files:**
- Create: `tools/assign-ids.mjs`, `tools/test/ids.test.mjs`
- Modify: `tools/build-levels.mjs`, `tools/build-compare.mjs`, `tools/verify.mjs`, `tools/levels/**/*.json`,
  `tools/levels/DESIGN.md`, `AGENTS.md`
- Move: `web/public/data/*.json` -> `server/internal/catalog/data/`

**Interfaces:**
- Produces: `levels.json` `{ version: 4, levels: [{ id: <uuid>, ... }] }`; `compare-levels.json` levels with uuid `id`
  (candidates also keep `name`); `compare-ratings.json` keyed by uuid.
- `assign-ids.mjs` adds `"id"` to every entry of `tools/levels/NN-*.json` and `candidates/batch-*.json` that has none,
  changing nothing else. The builders fail on a source entry without an id. Levels whose source is not committed
  (generated campaign levels, AI rounds 1-3) keep the id found in the previous output for the same layout.

- [ ] Step 1: Write `ids.test.mjs`: every level in both outputs has a v4 UUID, all unique; every source entry's id is
  in the output; every `compare-ratings` key is a lab level id.
- [ ] Step 2: `node tools/test/ids.test.mjs`. Expected: FAIL.
- [ ] Step 3: Implement. Convert the existing outputs once with a throwaway script (new ids, ratings re-keyed), then
  make the builders preserve them.
- [ ] Step 4: `node tools/assign-ids.mjs && node tools/build-levels.mjs --master 32 && node tools/build-compare.mjs`,
  twice. Expected: the second run changes nothing (`git diff --stat` identical).
- [ ] Step 5: `node tools/test/ids.test.mjs && node tools/verify.mjs`. Expected: PASS, 200 levels.
- [ ] Step 6: Commit `Give every level a permanent GUID`.

### Task 2: Database and catalog import

**Files:**
- Create: `server/go.mod`, `server/internal/db/{db.go,migrations/0001_levels.sql,db_test.go}`,
  `server/internal/catalog/{catalog.go,embed.go,catalog_test.go}`

**Interfaces:**
- Produces:
  - `db.Open(path string) (*sql.DB, error)` applies pending migrations (tracked with `PRAGMA user_version`), WAL,
    foreign keys on, busy timeout.
  - `catalog.Import(ctx, db, files fs.FS) error`
  - `catalog.Load(ctx, db) (Document, []byte, error)` with JSON
    `{"version": string, "campaign": [level], "lab": {"sets": [{key,title,specs?,columns,levels:[level]}]}}`;
    levels are the file objects unchanged, lab levels carry their AI rating as `rating`.
  - `catalog.Embedded fs.FS`
- Tables: `levels(id TEXT PRIMARY KEY, collection TEXT, set_key TEXT, position INTEGER, rows TEXT, data TEXT,
  layout_hash TEXT, active INTEGER)`, `meta(key TEXT PRIMARY KEY, value TEXT)`.

- [ ] Step 1: Tests with `fstest.MapFS` fixtures: opening twice runs migrations once; import then import again gives
  the same document and row count; removing a level drops it from the document and keeps the row with `active = 0`;
  editing a layout keeps the id and changes `version`; the embedded files import with 200 campaign levels.
- [ ] Step 2: `go test ./...` in `server/`. Expected: FAIL.
- [ ] Step 3: Implement. Import runs in one transaction. `version` is the hex SHA-256 of campaign and lab JSON.
- [ ] Step 4: `go test ./...`. Expected: PASS.
- [ ] Step 5: Commit `Add the SQLite database and the level import`.

### Task 3: HTTP server

**Files:**
- Create: `server/internal/api/{api.go,api_test.go}`, `server/main.go`

**Interfaces:**
- Produces: `api.New(db *sql.DB, doc catalog.Document, body []byte, web fs.FS) http.Handler`
  - `GET /api/health` -> 200 `{"status":"ok"}` (503 when the database does not answer)
  - `GET /api/catalog/version` -> `{"version": "..."}`, `Cache-Control: no-store`
  - `GET /api/catalog` -> the document, `ETag`, 304 on `If-None-Match`, gzip when accepted
  - other `/api/` -> 404 JSON; everything else: the file in `web`, else `index.html`; hashed `assets/` are cached
    for a year, the rest `no-cache`
- `main`: reads the environment, imports, serves with read and write timeouts, shuts down on SIGTERM;
  `games-server -healthcheck` requests `/api/health` on `PORT` and exits 0 or 1.

- [ ] Step 1: `httptest` tests for each line above, including `GET /sokoban/level/3` returning the index,
  `GET /api/nope` returning 404 JSON and `GET /../go.mod` not leaving the web root.
- [ ] Step 2: `go test ./...`. Expected: FAIL.
- [ ] Step 3: Implement.
- [ ] Step 4: `go test ./... && go vet ./... && CGO_ENABLED=0 go build ./...`. Expected: PASS.
- [ ] Step 5: Commit `Serve the catalog and the app from Go`.

### Task 4: The app uses the server

**Files:**
- Create: `web/src/shared/uuid.ts`
- Modify: `web/src/sokoban/state/{levels.ts,endless.ts,types.ts}`, tests that stub fetch, `vite.config.ts` (proxy
  `/api` to `localhost:8080`), `package.json` (`server`, `test:go`, `check`), `.claude/launch.json`, `README.md`

**Interfaces:**
- Produces: `loadCatalog(): Promise<{ version, campaign: LevelDef[], lab: { sets } }>` fetching `/api/catalog`, one
  request shared per page load and retried after a failure; `loadCampaign`, `loadLab` read from it.
  `uuid(): string` (v4 from `crypto.getRandomValues`; `randomUUID` needs HTTPS). Endless levels get `id: uuid()`.

- [ ] Step 1: Tests: `uuid()` matches the v4 pattern; two loads make one request; after a failed load the next one
  requests again; a stored endless level with id `e1` is still found; a new one has a UUID id.
- [ ] Step 2: `pnpm test`. Expected: FAIL.
- [ ] Step 3: Implement.
- [ ] Step 4: `pnpm check`. Expected: PASS.
- [ ] Step 5: Run server and `pnpm dev`; in the browser: levels, lab, play, win, reload. Build and check that the Go
  server alone serves a deep link.
- [ ] Step 6: Commit `Load levels from the server`.
