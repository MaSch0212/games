# Stage 3: Installable Offline App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The app installs on a home screen (iOS first), keeps all server levels and works without a network.

**Architecture:** `vite-plugin-pwa` precaches the app shell. The catalog lives in IndexedDB; the app starts from the
cached copy and compares version hashes in the background.

**Tech Stack:** vite-plugin-pwa 2 with Workbox 7, IndexedDB (no wrapper library), `fake-indexeddb` for tests.

**Spec:** `docs/superpowers/specs/2026-12-07-nas-hosting-pwa-ratings-design.md` (stage 3)

## Global Constraints

- A new app version is applied on the next start, never in mid-level.
- A level update or app update loses no local progress.
- The service worker never answers `/api/` from its cache and never serves the page for an `/api/` address.
- The first visit needs the server; after it the app needs no network to play.

## Review Focus

1. A response that is not a catalog (captive portal, proxy error page, empty campaign) must not replace the cached one
   (Task 1).
2. IndexedDB unavailable or throwing (private mode): the app still works online (Task 1).
3. A catalog update while a level is open does not restart or replace the level (Task 1).
4. Offline with nothing cached: a clear message, not a blank page (existing load error, Task 1 keeps it).
5. Offline reload of a deep link such as `/sokoban/level/3` (Task 2, browser check).

---

### Task 1: Cached catalog with background updates

**Files:**
- Create: `web/src/sokoban/state/catalog-store.ts`, `web/src/sokoban/state/levels.test.ts` (extend)
- Modify: `web/src/sokoban/state/levels.ts`, `hub/LevelsTab.tsx`, `lab/LabTab.tsx`, `web/src/main.tsx`, `test/setup.ts`

**Interfaces:**
- Produces: `readCatalog(): Promise<Catalog | undefined>`, `writeCatalog(c): Promise<void>` (both swallow storage
  errors); `loadCatalog()` returns the cached document when there is one, else downloads and stores it;
  `checkForUpdate(): Promise<void>` compares `/api/catalog/version`, downloads, validates, stores and publishes;
  `catalogVersion(): string` (Solid signal) used as resource source by the overview tabs;
  `watchForUpdates(): () => void` runs `checkForUpdate` now, on `online` and when the page becomes visible.

- [ ] Step 1: Tests: second load after `forgetCatalog()` works with `fetch` rejecting; `checkForUpdate` with a new
  hash replaces the cache and changes `catalogVersion()`; with the same hash it downloads nothing; an HTML or
  empty-campaign response leaves the cache; a throwing `indexedDB` still loads from the network; offline
  `checkForUpdate` resolves without throwing.
- [ ] Step 2: `pnpm test`. Expected: FAIL.
- [ ] Step 3: Implement. A catalog is valid when `version` is a non-empty string, `campaign` a non-empty array and
  `lab.sets` an array. Also request `navigator.storage.persist()` where it exists.
- [ ] Step 4: `pnpm test && pnpm typecheck`. Expected: PASS.
- [ ] Step 5: Commit `Keep the levels on the device and update them when the server's change`.

### Task 2: Manifest, service worker, icons, iOS hint

**Files:**
- Create: `web/public/{icon-192.png,icon-512.png,icon-maskable-512.png,apple-touch-icon.png}`,
  `tools/make-icons.py`, `web/src/shared/{pwa.ts,InstallHint.tsx,InstallHint.test.tsx}`
- Modify: `vite.config.ts`, `web/index.html`, `web/src/main.tsx`, home and hub pages, `README.md`

**Interfaces:**
- Produces: manifest `Games`, `display: standalone`, `start_url: /`, colours `#14171f`;
  `registerApp()` registers the worker (production only), applies an already waiting worker at start-up and looks for
  a new one when the page becomes visible; `<InstallHint/>` shows on iOS Safari when not installed, dismissible and
  remembered under `games.installHint`.

- [ ] Step 1: Tests for `InstallHint`: shown with an iPhone user agent; not when `navigator.standalone` is true, not on
  desktop; gone after dismissing, also after a remount.
- [ ] Step 2: `pnpm test`. Expected: FAIL.
- [ ] Step 3: Implement. Workbox: precache `**/*.{js,css,html,svg,png,json,webmanifest}`, `navigateFallback:
  /index.html`, denylist `^/api/`, `clientsClaim` off, no `skipWaiting` on install.
- [ ] Step 4: `pnpm check`. Expected: PASS and `dist/sw.js`, `dist/manifest.webmanifest` exist.
- [ ] Step 5: Browser against the Go server: wait for the worker, stop the server, reload `/sokoban/level/3`, play,
  open the overview and the endless tab. Expected: all work; console has no errors but the failed version check.
- [ ] Step 6: Commit `Make the app installable and playable offline`.
