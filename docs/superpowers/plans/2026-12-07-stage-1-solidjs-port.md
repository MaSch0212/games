# Stage 1: SolidJS Port Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The games run as one SolidJS single-page app built with Vite, with the same features and look as today, and
endless levels generate on several workers.

**Architecture:** `web/` holds the app. The rules, solver and generator move unchanged to `web/src/sokoban/core/`
(plain JS, also imported by `tools/*.mjs`). UI state becomes small TypeScript modules plus Solid components; the canvas
renderer stays imperative. Level JSON is served as static files from `web/public/data/` until stage 2.

**Tech Stack:** SolidJS 1.9 (not 2.0: released 2026-11-17, and `vite-plugin-solid` 2.x requires Solid 1),
`@solidjs/router` (its release for Solid 1), Vite 8, TypeScript 7 (`tsc --noEmit`), Vitest, jsdom,
`@solidjs/testing-library`, pnpm 12, Node 26, versions pinned in `mise.toml`.

**Spec:** `docs/superpowers/specs/2026-12-07-nas-hosting-pwa-ratings-design.md` (stage 1)

## Global Constraints

- Work on branch `feat/solidjs-port`; do not push or merge without being asked.
- No behaviour or look changes, except the parallel generation of Task 8. The source of truth for behaviour is the old
  code in `games/sokoban/` and `index.html`; read the file you are porting.
- `core/` stays plain JavaScript with no DOM or Solid imports. `node tools/*.mjs` must keep working without a build.
- localStorage keys and formats are unchanged: `games.sokoban.v2`, `games.sokoban.endless.v1`, `sokoban.filters`,
  `games.lang`.
- Languages en and de, `?lang=` override, strings copied from `strings.js` unchanged.
- Nothing is loaded from the internet at runtime.
- One root `package.json` (`"type": "module"`) with scripts `dev`, `build` (output `dist/`), `test`, `typecheck`,
  and `check` (typecheck, vitest, `node tools/test/solver.test.mjs`, build).

## Review Focus

1. Leave a level and open another: one key press is exactly one move, and no old worker, timer or animation frame runs
   (test in Task 6).
2. Deep links and reloads: a locked level number, `abc`, or an unknown endless or lab id must not crash (Task 6).
3. Existing, corrupted or unavailable localStorage: old progress is read; garbage or a throwing storage starts empty
   (Task 3).
4. Cancel or navigate away while generating: no level is stored and no navigation happens later (Tasks 3 and 4).
5. Styles bleeding between pages: the overview scrolls, the game page does not, after navigating back and forth (Task 2).

---

### Task 1: Tooling and the move of the core

**Files:**
- Create: `package.json` (extend), `pnpm-lock.yaml`, `mise.toml`, `tsconfig.json`, `vite.config.ts`,
  `web/index.html`, `web/src/main.tsx`
- Move: `games/sokoban/{engine,fast,solver,analyze,classify,generator,endless-gen}.js` -> `web/src/sokoban/core/`;
  `games/sokoban/{levels,compare-levels,compare-ratings}.json` -> `web/public/data/`;
  `shared/icons.svg`, `shared/icons-LICENSE.txt`, `games.json` -> `web/public/`
- Modify: `tools/*.mjs`, `tools/test/*.mjs` (import and output paths), `.gitignore` (`dist/`), `AGENTS.md`,
  `.claude/skills/sokoban-level-design/SKILL.md` (paths)

**Interfaces:**
- Produces: core modules at `web/src/sokoban/core/<name>.js` with unchanged exports; data at `/data/*.json`, icons at
  `/icons.svg`.

- [ ] Step 1: `git switch -c feat/solidjs-port`; move files with `git mv` and fix the tool paths.
- [ ] Step 2: `node tools/test/solver.test.mjs && node tools/verify.mjs`. Expected: `0 failed`, `all 200 levels verified`.
- [ ] Step 3: `node tools/build-levels.mjs --master 32 && git status --short web/public/data`. Expected: no change.
- [ ] Step 4: Add the toolchain. Vite `root: 'web'`, `build.outDir: '../dist'`; Vitest `environment: 'jsdom'`,
  `include: ['src/**/*.test.{ts,tsx}']`; tsconfig `strict`, `allowJs`, `checkJs: false`, `jsx: 'preserve'`,
  `jsxImportSource: 'solid-js'`.
- [ ] Step 5: `pnpm build && pnpm typecheck`. Expected: both succeed, `dist/data/levels.json` exists.
- [ ] Step 6: Commit `Move the Sokoban core into web/ and add the Vite toolchain`.

### Task 2: App shell, translations, styles, home page

**Files:**
- Create: `web/src/App.tsx`, `web/src/shared/{i18n.ts,Icon.tsx,page.ts}`, `web/src/sokoban/strings.ts`,
  `web/src/home/HomePage.tsx`, `web/src/styles/{shared,game,hub,home}.css`
- Test: `web/src/shared/i18n.test.ts`, `web/src/App.test.tsx`

**Interfaces:**
- Produces: `createI18n(dicts): { lang, t(key: string, vars?: Record<string, unknown>): string }`;
  `<Icon name="play" class?="..."/>` (renders `<svg class="i"><use href="/icons.svg#play"/>`);
  `usePageClass(name: 'home' | 'hub' | 'game'): void` (sets that class on `<body>`, removes it on cleanup).
- Routes: `/` home, `/sokoban` overview (`#endless`, `#lab` select the tab), `/sokoban/level/:n`,
  `/sokoban/endless/:id`, `/sokoban/lab/:id`; anything else redirects to `/`.

- [ ] Step 1: Write failing tests.

```ts
test('german falls back to english, then to the key', () => {
  localStorage.setItem('games.lang', 'de');
  const { t } = createI18n({ en: { a: 'A {n}', b: 'B' }, de: { b: 'Be' } });
  expect([t('b'), t('a', { n: 2 }), t('zz')]).toEqual(['Be', 'A 2', 'zz']);
});
test('the page class follows the route', async () => {
  // render <App/> at "/", then navigate to "/sokoban"
  expect(document.body.classList.contains('hub')).toBe(true);
  expect(document.body.classList.contains('home')).toBe(false);
});
```

- [ ] Step 2: `pnpm test`. Expected: FAIL (modules missing).
- [ ] Step 3: Implement. Port the CSS from `shared/style.css`, `games/sokoban/style.css`, `hub.css` and the inline
  style of `index.html`; every rule on `html`, `body` or a bare `header` is scoped to the page class
  (`body.game`, `html:has(body.game)`, ...). Import order: shared, game, hub, home.
- [ ] Step 4: `pnpm test && pnpm typecheck`. Expected: PASS.
- [ ] Step 5: Commit `Add the SolidJS app shell and home page`.

### Task 3: Saved progress and endless store

**Files:**
- Create: `web/src/sokoban/state/{save.ts,endless.ts,levels.ts,types.ts}`, `web/src/sokoban/workers/endless-worker.js`
- Test: `web/src/sokoban/state/{save,endless}.test.ts`

**Interfaces:**
- Produces:
  - `type LevelDef = { id: string; rows: string[]; par: number; score: number; tier: number; label: string; mech: string[]; n?: number; name?: string }`
  - `createSave(storage?: Storage)` -> `{ best(id): number | undefined; flawless(id): boolean; seen(feature): boolean;
    recordWin(def, moves, usedUndo): { isBest: boolean; hadBest: boolean; stars: number; flawless: boolean };
    markSeen(features: string[]): void; starsOf(def): number; isDone(def): boolean; maxUnlocked(levels): number }`,
    reactive (Solid store), with a default instance `save`.
  - `createEndless(storage?: Storage, spawn?: () => WorkerLike)` -> `{ settings(); setSettings(s); count();
    page(offset, limit); find(id); generate(settings, opts?): { promise: Promise<LevelDef | null>; cancel(): void } }`,
    default instance `endless`. Ids stay `'e' + n` (GUIDs come in stage 2).
  - `loadCampaign(): Promise<LevelDef[]>`, `loadLab(): Promise<{ data, ratings }>` fetching `/data/*.json`.

- [ ] Step 1: Write failing tests.

```ts
test('reads progress written by the old app', () => {
  localStorage.setItem('games.sokoban.v2', JSON.stringify({ best: { 'basics-01': 3 }, flawless: {}, seen: ['basic'] }));
  const s = createSave(localStorage);
  expect([s.best('basics-01'), s.seen('basic')]).toEqual([3, true]);
});
test.each(['not json', 'null', '5', '{"best":null}'])('survives stored garbage %s', (raw) => {
  localStorage.setItem('games.sokoban.v2', raw);
  expect(createSave(localStorage).best('x')).toBeUndefined();
});
test('works when storage throws', () => {
  const broken = { getItem: () => { throw new Error(); }, setItem: () => { throw new Error(); } } as unknown as Storage;
  const s = createSave(broken);
  expect(() => s.recordWin({ id: 'a', par: 3 } as LevelDef, 3, false)).not.toThrow();
  expect(s.best('a')).toBe(3);
});
test('a cancelled generation stores nothing and resolves null', async () => {
  const worker = { postMessage: vi.fn(), terminate: vi.fn(), onmessage: null as any, onerror: null as any };
  const e = createEndless(localStorage, () => worker);
  const job = e.generate(e.settings());
  job.cancel();
  worker.onmessage?.({ data: { type: 'done', level: { rows: ['###'], used: [] } } });
  expect(await job.promise).toBeNull();
  expect(e.count()).toBe(0);
  expect(worker.terminate).toHaveBeenCalled();
});
```

- [ ] Step 2: `pnpm test`. Expected: FAIL.
- [ ] Step 3: Implement from `common.js` and `endless.js`.
- [ ] Step 4: `pnpm test && pnpm typecheck`. Expected: PASS.
- [ ] Step 5: Commit `Port saved progress and the endless store`.

### Task 4: Sokoban overview (Levels and Endless)

**Files:**
- Create: `web/src/sokoban/hub/{HubPage,LevelsTab,EndlessTab,LevelTile,Filters,SettingsDialog}.tsx`,
  `web/src/sokoban/GeneratingDialog.tsx`
- Test: `web/src/sokoban/hub/HubPage.test.tsx`

**Interfaces:**
- Consumes: Tasks 2 and 3.
- Produces: `<LevelTile level number href locked current?/>`;
  `<GeneratingDialog settings onDone(def) onClose/>` (starts on mount, cancels on cleanup);
  `usePassesFilter(): (level: LevelDef) => boolean` from `Filters.tsx`.

- [ ] Step 1: Write failing tests: with three stubbed levels and progress on the first, tiles 1 and 2 are links to
  `/sokoban/level/1` and `/2` and tile 3 is a disabled button; "Not 3 stars" hides a three-star level and the locked
  one and survives a remount; unmounting `GeneratingDialog` calls `cancel` and `onDone` is never called.
- [ ] Step 2: `pnpm test`. Expected: FAIL.
- [ ] Step 3: Implement from `hub.js` and `index.html`; the endless list keeps lazy loading (48 per page,
  `IntersectionObserver`, disconnected on cleanup).
- [ ] Step 4: `pnpm test && pnpm typecheck`. Expected: PASS.
- [ ] Step 5: Commit `Port the Sokoban overview`.

### Task 5: AI lab tab

**Files:**
- Create: `web/src/sokoban/lab/{LabTab,LabTip}.tsx`, `web/src/sokoban/lab/preview.ts`
- Test: `web/src/sokoban/lab/LabTab.test.tsx`

**Interfaces:**
- Consumes: `LevelTile` styles, `loadLab`, `usePassesFilter`.
- Produces: `drawPreview(rows: string[]): HTMLCanvasElement` (returns the canvas even without a 2D context).

- [ ] Step 1: Write failing tests with one stubbed set: a tile links to `/sokoban/lab/<id>`; its description is not in
  the document until focus or the info button; Escape removes it; a failing fetch shows the `loadError` text.
- [ ] Step 2: `pnpm test`. Expected: FAIL.
- [ ] Step 3: Implement from `lab.js`; window listeners and the popup are removed on cleanup.
- [ ] Step 4: `pnpm test && pnpm typecheck`. Expected: PASS.
- [ ] Step 5: Commit `Port the AI lab tab`.

### Task 6: Game page

**Files:**
- Create: `web/src/sokoban/game/{GamePage,WinDialog,TutorialDialog}.tsx`,
  `web/src/sokoban/game/{session,renderer,stuck,input}.ts`, `web/src/sokoban/workers/stuck-worker.js`
- Test: `web/src/sokoban/game/{session.test.ts,GamePage.test.tsx}`

**Interfaces:**
- Consumes: core, `save`, `endless`, loaders, `GeneratingDialog`.
- Produces:
  - `createSession(def)` -> `{ L; state(); moves(); usedUndo(); won(); canUndo();
    move(dir: 'up'|'down'|'left'|'right'): StepEvent | null; undo(): void; restart(): void;
    undoWhile(isStuck: (s) => boolean): void }`
  - `createRenderer(canvas, stage)` -> `{ load(L, state); show(state, ev?); setStuck(v); confetti(stars); destroy() }`;
    does nothing when `getContext` returns null (jsdom).
  - `createStuckDetector(onChange: (stuck: boolean) => void)` -> `{ init(L, rows); check(state, parentStuck, won);
    verdictOf(state); destroy() }`
  - `bindInput(target, { move, undo, restart }): () => void` (keyboard, drag and tap on the board; D-pad repeat)

- [ ] Step 1: Write failing tests.

```ts
const corridor = { id: 't', rows: ['######', '#@ $.#', '######'], par: 2, tier: 1, label: 'Easy', score: 1, mech: [] };
test('move, undo, win', () => {
  const s = createSession(corridor);
  s.move('right'); s.undo();
  expect([s.moves(), s.usedUndo(), s.canUndo()]).toEqual([0, true, false]);
  s.restart(); s.move('right'); s.move('right');
  expect([s.won(), s.moves(), s.usedUndo()]).toEqual([true, 2, false]);
  expect(s.move('left')).toBeNull();
});
```

  `GamePage.test.tsx`, with stubbed loaders: after opening level 1, going to the overview and opening it again, one
  `ArrowRight` keydown shows `Moves 1`; the stuck worker was terminated on leave; `/sokoban/level/99` and
  `/sokoban/level/abc` open the highest unlocked level and rewrite the URL; `/sokoban/endless/nope` redirects to
  `/sokoban#endless`; `/sokoban/lab/nope` opens the first lab level.

- [ ] Step 2: `pnpm test`. Expected: FAIL.
- [ ] Step 3: Implement from `sokoban.js` and `play.html`. `renderer.ts` is a move of the drawing, animation, confetti
  and tutorial illustration code, not a rewrite. Changing the route parameter loads the new level without a reload;
  every listener, timer, frame, observer and worker is released in `onCleanup`.
- [ ] Step 4: `pnpm test && pnpm typecheck`. Expected: PASS.
- [ ] Step 5: Commit `Port the game page`.

### Task 7: Remove the old pages, document, verify

**Files:**
- Delete: `games/`, `index.html`, `shared/`
- Modify: `README.md` (run: `pnpm install`, `pnpm dev`; new layout; the "Hosting on a NAS" copy-the-folder section is
  replaced by a note that the container comes in stage 5), `AGENTS.md` (`pnpm check`), `.claude/launch.json`

- [ ] Step 1: Delete, update docs, set launch config to `pnpm dev` on port 5173.
- [ ] Step 2: `pnpm check`. Expected: all pass.
- [ ] Step 3: In the browser pane, at desktop and 375x812: home, all three tabs, play and finish campaign level 1
  (tutorial, win dialog, next), an ice level, endless generate, a lab level and its back link, reload on a deep link,
  `?lang=de`. No console errors; overview scrolls, game page does not. Compare against `main` screenshots.
- [ ] Step 4: Commit `Remove the old static pages`.

### Task 8: Parallel endless generation

**Files:**
- Modify: `web/src/sokoban/core/endless-gen.js`, `web/src/sokoban/state/endless.ts`
- Test: `web/src/sokoban/state/endless.test.ts`

**Interfaces:**
- Produces: `generateLevel(params, opts)` also accepts `opts.target` (1-5) instead of drawing one from the seed;
  `createEndless(storage, spawn, workers = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)))`.

The target tier is drawn once on the main thread and given to every worker. Otherwise "mixed" would drift towards easy
levels, because those finish first. The first `exact` result wins and the other workers are terminated; if none is
exact, the result closest to the target wins, then the higher score when the target is 3 or more.

- [ ] Step 1: Write failing tests with fake workers (`workers = 3`): all three receive the same `target`; an `exact`
  reply from the second resolves, stores one level and terminates all three; with three non-exact replies of tiers
  2, 4, 3 and target 4, the tier 4 one is stored; cancel terminates all three.
- [ ] Step 2: `pnpm test`. Expected: FAIL.
- [ ] Step 3: Implement. A worker error counts as an empty reply; if every worker fails, generate on the main thread as
  today.
- [ ] Step 4: `pnpm check`. Expected: PASS.
- [ ] Step 5: In the browser, generate 5 extra large Master levels and report the times against 5.5 s average (Node,
  single thread, 2026-12-07).
- [ ] Step 6: Commit `Generate endless levels on several workers`.
