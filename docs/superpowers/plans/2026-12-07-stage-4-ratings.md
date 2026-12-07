# Stage 4: Level Ratings and Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Players rate levels anonymously with 1-5 stars; the owner downloads the ratings.

**Architecture:** A `ratings` table and two endpoints in the Go server. The app keeps the vote and an outbox in local
storage and sends it whenever the server can be reached.

**Tech Stack:** as stages 2 and 3.

**Spec:** `docs/superpowers/specs/2026-12-07-nas-hosting-pwa-ratings-design.md` (stage 4)

## Global Constraints

- Rating is optional and anonymous: no IP address, cookie or other identifier is stored.
- `GET /api/admin/ratings` needs `Authorization: Bearer $ADMIN_TOKEN` and does not exist when `ADMIN_TOKEN` is unset.
- Request body at most 4 KiB; a layout is 3-32 rows of at most 32 tile characters with one player.
- A rating records the layout it was given for, also when the level changed since.

## Review Focus

1. A rating given offline reaches the server later, once (Task 2).
2. A rating the server refuses must not block the ones queued behind it (Task 2).
3. Broken or blocked local storage must not break the win dialog (Task 2).
4. Hostile input: huge body, extra stars, markup in the app version, spreadsheet formulas in the CSV (Task 1).
5. Keyboard play: Enter in the win dialog still goes to the next level, not to a star (Task 2).

---

### Task 1: Rating storage, submit and export

**Files:**
- Create: `server/internal/db/migrations/0002_ratings.sql`, `server/internal/ratings/{ratings.go,ratings_test.go}`
- Modify: `server/internal/api/{api.go,api_test.go}`, `server/main.go` (`ADMIN_TOKEN`)

**Interfaces:**
- Table `ratings(id, level_id REFERENCES levels(id), layout_hash, rows, stars CHECK 1-5, app_version, created_at)`.
- `ratings.Submission{Level string; Stars int; Rows []string; App string}` (JSON `level`, `stars`, `rows`, `app`).
- `ratings.Add(ctx, db, s) error`: `ratings.ErrInvalid` for bad input, `ratings.ErrUnknownLevel` for an unknown id
  without rows. An unknown id with rows becomes a level of collection `endless`. A known level without rows is rated
  with its current layout.
- `ratings.List(ctx, db) ([]ratings.Rating, error)` with `id, level, collection, number, name, stars, appVersion,
  createdAt, layoutHash, rows`.
- `api.New(db, doc, body, web, adminToken string)`: `POST /api/ratings` -> 204 / 400 / 404 / 413 / 415;
  `GET /api/admin/ratings` -> JSON, CSV with `?format=csv`; 401 on a wrong token.

- [ ] Step 1: Tests for each line above and Review Focus 4.
- [ ] Step 2: `go test ./...`. Expected: FAIL.
- [ ] Step 3: Implement. Constant-time token comparison. CSV layout cell: rows joined and enclosed with `|`.
- [ ] Step 4: `go test ./... && go vet ./...`. Expected: PASS.
- [ ] Step 5: Commit `Store level ratings and let the owner export them`.

### Task 2: Stars in the "Level complete" dialog

**Files:**
- Create: `web/src/sokoban/state/{ratings.ts,ratings.test.ts}`, `web/src/sokoban/game/{RateLevel.tsx,RateLevel.test.tsx}`
- Modify: `game/{WinDialog.tsx,Game.tsx}`, `strings.ts`, `main.tsx`, `vite.config.ts` (`__APP_VERSION__`),
  `styles/game.css`, `README.md`

**Interfaces:**
- `ratingOf(id): number` (0 = not rated), `rate(level: {id, rows}, stars): void`, `flush(): Promise<void>`,
  `canRate(id): boolean` (v4 UUID only). Storage key `games.sokoban.ratings.v1`.
- `flush` sends oldest first; drops an entry on success or a 4xx refusal (not 408/429); stops on no network or 5xx;
  one flush at a time. Runs after `rate`, at start and when the network returns.
- `<RateLevel level={def}/>`: five buttons "Rate N of 5 stars"; after a vote they show it and are disabled.

- [ ] Step 1: Tests for the interfaces and Review Focus 1, 2, 3, 5.
- [ ] Step 2: `pnpm test`. Expected: FAIL.
- [ ] Step 3: Implement.
- [ ] Step 4: `pnpm check`. Expected: PASS.
- [ ] Step 5: Browser: win a level, rate, read it back from the export; rate with the server stopped, start it, reload.
- [ ] Step 6: Commit `Let players rate a level after solving it`.
