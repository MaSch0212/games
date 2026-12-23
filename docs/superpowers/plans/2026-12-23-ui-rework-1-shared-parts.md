# New look, step 1: style guide and shared parts. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The style guide, the colour variables, the shared parts and the page frame of the new look, with a page for development that shows them all. Players see no change yet.

**Architecture:** New components live in `web/src/shared/ui/` and `web/src/shared/page/`, each with its own CSS file and classes that start with `ui-`. Today's style sheets move into one cascade layer, so the new, unlayered styles always win and nothing old has to be edited. One module decides the layout.

**Tech Stack:** SolidJS 1.9, @solidjs/router 1, Vite 8, plain CSS, vitest 5 with jsdom and @solidjs/testing-library. No new dependency.

**Spec:** [the design](../specs/2026-12-23-ui-rework-design.md) and [every screen](../specs/2026-12-23-ui-rework-screens.md). Approved screens: https://claude.ai/artifact/GeiV5mbTFCLXJK8BX8Cg1Z (board `X` is `project/R3-X.dc.html`).

## Global Constraints

- Nothing changes for players in this step: no page of the app uses the new parts yet, no changeset, no release.
- A shared component never asks which game it is in; the game hands over what differs.
- Layouts: phone upright under 600 px wide; phone on its side wider than high and lower than 500 px; tablet upright 600 to 999; tablet on its side 1000 to 1279; desktop from 1280. Components have no breakpoints of their own.
- Light is only other values of the same variables.
- Text at least 4.5 : 1. Buttons at least 44 px. Visible focus. Never colour alone.
- Reduced motion: nothing moves by itself; things appear or fade in.
- Values that change sit in a box of fixed size with digits of equal width; too long a value gets smaller, never the box bigger.
- Every text a component brings itself is in English and German (`createI18n`).
- Every new button is heard: the tap comes by itself; `data-sfx="open"`, `"close"` or `"toggle"` where it opens, closes or toggles (`docs/audio.md`).
- No `alert` or `confirm`. No emoji as icons; icons come from Lucide into `web/public/icons.svg` (ISC).
- Comments and texts in the plain style of the files around them. Commit after each task, on main, unpushed.
- From Task 3 on, a component is added together with its lines in `docs/ui-style.md` and its section on `/dev/ui` (the test of Task 3 checks it).

## Review Focus

1. A dialog opens over a drawer and Escape is pressed: only the one on top closes, and focus goes back to the button that opened it (Task 7).
2. A value longer than usual, such as `1:23:45` in a box made for `59:59`: the text gets smaller, the box keeps its width (Task 4).
3. A question is open and a second one is asked: they come one after the other, none is lost (Task 8).
4. Loading that ends within 300 ms shows nothing at all, not a flicker (Task 10).
5. A tab's name in German is too long for a 360 px phone: the text gets smaller, no tab is cut or pushed out (Task 11).

## Files

| File | Holds |
|---|---|
| `docs/ui-style.md` | The style guide |
| `web/src/styles/tokens.css` | The variables `--ui-…`, dark and light |
| `web/src/styles/old.css` | Imports today's style sheets into the layer `old` |
| `web/src/shared/layout.ts` | Which layout is shown |
| `web/src/shared/ui/*.tsx`, `*.css` | One file per part (Tasks 3 to 10), CSS beside it |
| `web/src/shared/page/PageFrame.tsx`, `HolidayEdge.tsx` | The frame of a page and the holiday on a card's edge |
| `web/src/shared/dev/UiPage.tsx` | `/dev/ui`, development only |

---

### Task 1: Style guide, variables, old styles in a layer

**Files:**
- Create: `docs/ui-style.md`, `web/src/styles/tokens.css`, `web/src/styles/old.css`
- Modify: `web/src/App.tsx:33-46` (the style imports), `AGENTS.md`
- Test: `web/src/styles/tokens.test.ts`

**Interfaces:**
- Produces: the variables below; the layer `old`.

- [ ] **Step 1: Record how the app looks now**

Start the servers `server` and `games` from `.claude/launch.json`. On `/`, `/settings`, `/leaderboard`, `/achievements`, `/crates`, `/crates/level/1`, `/crates/editor`, `/bubbles`, `/bubbles/level/1`, `/hive`, `/hive/level/1`, at 390 × 844 and 1440 × 900, dark and light, keep the computed style of every element inside `#app` (all properties except `width`, `height`, `inline-size`, `block-size`, `perspective-origin`, `transform-origin` and running animations' values) as one JSON file per case in the scratchpad.

- [ ] **Step 2: Write the failing test**

`tokens.test.ts` reads `tokens.css` as text (`readFileSync`), collects the variables of `:root` and of `:root[data-theme="light"]`, and holds a small `contrast(a, b)` after WCAG 2.

```ts
test('light changes only variables that dark has, and every colour', () => {
  expect(Object.keys(light).filter((k) => !(k in dark))).toEqual([]);
  const same = ['--ui-gold-edge', '--ui-gold-top', '--ui-on-accent', '--ui-on-danger', '--ui-red-bottom', '--ui-red-line', '--ui-red-top'];
  expect(Object.keys(dark).filter((k) => /#|rgba/.test(dark[k]) && !(k in light)).sort()).toEqual(same);
});
const TEXT = ['--ui-text', '--ui-text-2', '--ui-muted', '--ui-accent-text', '--ui-ok-text', '--ui-info-text', '--ui-danger-text', '--ui-help-text'];
const ON = ['--ui-bg', '--ui-card-top', '--ui-card-bottom', '--ui-panel-top', '--ui-panel-bottom', '--ui-raised-top', '--ui-raised-bottom'];
for (const [name, set] of [['dark', dark], ['light', { ...dark, ...light }]] as const) {
  test.each(TEXT.flatMap((a) => ON.map((b) => [a, b])))(`${name}: %s can be read on %s`, (a, b) => {
    expect(contrast(set[a], set[b])).toBeGreaterThanOrEqual(4.5);
  });
  test(`${name}: text on gold, red and the line`, () => {
    for (const [a, b] of [['--ui-on-accent', '--ui-gold-bottom'], ['--ui-on-danger', '--ui-red-top'], ['--ui-note-text', '--ui-note-top'], ['--ui-note-text-2', '--ui-note-bottom']]) {
      expect(contrast(set[a], set[b])).toBeGreaterThanOrEqual(4.5);
    }
  });
}
```

- [ ] **Step 3: Run it to see it fail**

Run: `pnpm exec vitest run web/src/styles`
Expected: FAIL, `tokens.css` not found

- [ ] **Step 4: Write `tokens.css`**

| Variable | Dark | Light |
|---|---|---|
| `--ui-bg` | `#14171f` | `#eef1f7` |
| `--ui-text` / `-2` / `--ui-muted` | `#e8ebf3` / `#c3cadb` / `#a3abbf` | `#1b2130` / `#454e62` / `#5a6275` |
| `--ui-accent` | `#ffb547` | `#ffae38` |
| `--ui-accent-text`, `--ui-ok-text`, `--ui-info-text`, `--ui-danger-text`, `--ui-help-text` | `#ffb547`, `#5ed39a`, `#8fd8ff`, `#ff9b9b`, `#c58bff` | `#a05500`, `#13734a`, `#1668a3`, `#c42f2f`, `#7a2fc0` |
| `--ui-on-accent`, `--ui-on-danger` | `#1a1300`, `#ffffff` | the same |
| `--ui-line`, `--ui-sunken`, `--ui-edge` | `#2d3448`, `#10131b`, `#0c0e14` | `#d5dbe7`, `#dbe1ec`, `#b9c2d4` |
| `--ui-raised-top`, `-bottom`, `-line` | `#303852`, `#1e2330`, `#3d4660` | `#ffffff`, `#eaeef6`, `#bcc5d6` |
| `--ui-gold-top`, `-bottom`, `-line`, `-edge` | `#ffc768`, `#ffb547`, `#ffd385`, `#b5741c` | `#ffc768`, `#ffae38`, `#f0a83a`, `#b5741c` |
| `--ui-red-top`, `-bottom`, `-line` | `#c23f48`, `#96303a`, `#ec8b90` | the same three |
| `--ui-card-top`, `-bottom`, `-line` | `#262d42`, `#1b2030`, `#39425c` | `#ffffff`, `#f4f6fb`, `#c9d1df` |
| `--ui-card-lit-top`, `-bottom` | `#34406a`, `#1f2537` | `#ffffff`, `#e6ebfa` |
| `--ui-panel-top`, `-bottom`, `-line` | `#2b3350`, `#1e2330`, `#4a5574` | `#ffffff`, `#eaeef6`, `#c2cad9` |
| `--ui-veil` | `rgba(8, 10, 16, 0.72)` | `rgba(24, 32, 54, 0.5)` |
| `--ui-note-top`, `-bottom`, `-line`, `-text`, `-text-2` | `#3a3226`, `#2a2622`, `#6a5a3a`, `#fff0d6`, `#dccfb6` | `#fff6e4`, `#ffe7bd`, `#e6c07a`, `#5a3500`, `#6b4a1a` |
| `--ui-skeleton`, `--ui-off` | `#262d40`, `#3a4156` | `#dfe5ef`, `#cdd3df` |
| `--ui-tier-1` … `-5` | `#5ed39a`, `#7ec8ff`, `#ffb547`, `#ff7b7b`, `#c58bff` | `#2bb673`, `#3a9be8`, `#f29d16`, `#e5484d`, `#9b5de5` |
| `--ui-star`, `--ui-badge`, `--ui-badge-top`, `--ui-star-tip` | `#ffc13d`, `#ffd24a`, `#8fd8ff`, `#c9d3e6` | `#f7ab05`, `#f0b400`, `#1f8fd6`, `#9aa6bd` |
| `--ui-shadow` (raised), `--ui-shadow-card`, `--ui-shadow-panel` | `0 8px 16px rgba(0,0,0,.35)`, `0 14px 28px rgba(0,0,0,.4)`, `0 16px 40px rgba(0,0,0,.6)` | `0 8px 16px rgba(20,30,60,.15)`, `0 14px 28px rgba(20,30,60,.17)`, `0 16px 40px rgba(20,30,60,.25)` |
| `--ui-shine` (inner line at the top) | `inset 0 1px 0 rgba(255,255,255,.12)` | `inset 0 1px 0 rgba(255,255,255,.9)` |

Where both columns have the same value it stands only in `:root`. One set for both: spacing `--ui-s1` … `--ui-s6` = 4, 8, 12, 16, 20, 28 px; corners `--ui-r-tile` 14, `--ui-r-card` 20, `--ui-r-panel` 24 px, `--ui-r-round` 999px; type `--ui-f-small` 14, `--ui-f` 16, `--ui-f-card` 18, `--ui-f-dialog` 22, `--ui-f-page` 27 px (weights 500 for text, 600 labels, 700 card titles, 800 titles); `--ui-tap` 44px; times `--ui-t-press` 80ms, `--ui-t-in` 220ms, `--ui-t-slow` 600ms; `--ui-ease-pop` `cubic-bezier(.2,.9,.3,1.25)`. Layers of the page: `--ui-z-bar` 20, `--ui-z-veil` 60, `--ui-z-panel` 61, `--ui-z-pop` 90.

If a pair fails the test, make the text darker (light) or lighter (dark), not the surface, and correct the table in the guide.

- [ ] **Step 5: Put today's sheets into a layer**

`old.css` starts with `@layer old;` and imports the 14 sheets in today's order (`@import './shared.css' layer(old);` …). `App.tsx` imports `./styles/old.css`, then `./styles/tokens.css`.

- [ ] **Step 6: Run the test and compare the pages**

Run: `pnpm exec vitest run web/src/styles && pnpm typecheck && pnpm build`
Expected: PASS, and in `dist` the CSS holds `@layer old`.
Repeat Step 1 and compare: no element differs. Whatever differs is fixed in how the layer is set up, not in the old sheets.

- [ ] **Step 7: Write `docs/ui-style.md`**

Sections, in this order: *What it looks like* (lively, a bit playful, raised, few things at once; not flat, not crowded); *Colours* (the table above by purpose: when to use which, never a hex value in a component); *Type, spacing, corners, shadows*; *Layouts* (the five, and that `shared/layout.ts` decides); *Rules* (the 13 of the design, each in one or two sentences); *Motion* (press, open, pop; what reduced motion does); *Holidays* (the recipe); *Light*; *Words* (short, plain, what the player can do now; both languages); *Parts* (empty until Task 3: a heading per component file, what it is for, when not to use it); *Adding a page, a game, a holiday*; *Before you are done* (the five layouts, dark and light, German, longest values, reduced motion, keyboard, offline). It links the design and the approved screens. Under 250 lines at this point.

In `AGENTS.md`, after the paragraph about sound effects:

> The look: read `docs/ui-style.md` before adding or changing anything players see. Use its variables and the shared parts
> (`web/src/shared/ui/`, `web/src/shared/page/`); a new part goes into the guide and onto `/dev/ui` in the same commit. The approved
> designs and the plan behind them: `docs/superpowers/specs/2026-12-23-ui-rework-design.md`.

- [ ] **Step 8: Commit** `Style guide of the new look, its colours as variables; today's styles in a layer`

---

### Task 2: Which layout is shown

**Files:** Create `web/src/shared/layout.ts`; Test `web/src/shared/layout.test.ts`

**Interfaces:**
- Produces: `type Layout = 'phone' | 'phone-side' | 'tablet' | 'tablet-side' | 'desktop'`; `layoutFor(width: number, height: number): Layout`; `playLayoutFor(width: number, height: number, touch: boolean): Layout`; signals `layout(): Layout`, `playLayout(): Layout`; `watchLayout(): void` (called once in `App.tsx`; sets `data-layout` and `data-play` on `<html>`, follows `resize`).

- [ ] **Step 1: Write the failing test**

```ts
test.each([
  [390, 844, 'phone'], [360, 640, 'phone'], [599, 900, 'phone'], [844, 390, 'phone-side'], [932, 430, 'phone-side'], [1400, 480, 'phone-side'],
  [600, 900, 'tablet'], [820, 1180, 'tablet'], [999, 700, 'tablet'], [1000, 700, 'tablet-side'], [1180, 820, 'tablet-side'], [1280, 720, 'desktop'], [1440, 900, 'desktop'],
] as const)('%i x %i is %s', (w, h, l) => expect(layoutFor(w, h)).toBe(l));

test('a play area: by touch never the desktop, by mouse the desktop where it fits', () => {
  expect(playLayoutFor(1440, 900, true)).toBe('tablet-side');
  expect(playLayoutFor(1366, 1500, true)).toBe('tablet');
  expect(playLayoutFor(1100, 800, false)).toBe('desktop');
  expect(playLayoutFor(820, 1180, false)).toBe('tablet');
  expect(playLayoutFor(844, 390, false)).toBe('phone-side');
});

test('turning the device changes the signal and the mark on <html>', () => { /* set innerWidth/innerHeight to 390 x 844, watchLayout(), then 844 x 390 and dispatch resize: layout() and document.documentElement.dataset.layout go from 'phone' to 'phone-side' */ });
```

- [ ] **Step 2: Run it to see it fail** — `pnpm exec vitest run web/src/shared/layout.test.ts`, FAIL
- [ ] **Step 3: Implement.** `phone-side` is asked first (`width > height && height < 500`). For a play area with a mouse, both side layouts of a tablet count as `desktop` from 1000 px; with touch, `desktop` becomes `tablet-side`, or `tablet` when higher than wide. Touch is `touchScreen()` from `shared/prefs.ts`.
- [ ] **Step 4: Run it to see it pass**
- [ ] **Step 5: Commit** `New look: one place decides which layout is shown`

---

### Task 3: Buttons, the development page, and the guide kept complete

**Files:**
- Create: `web/src/shared/ui/Button.tsx`, `button.css`, `web/src/shared/dev/UiPage.tsx`, `ui-page.css`
- Modify: `web/src/App.tsx` (route `/dev/ui`, only with `import.meta.env.DEV`, lazy, as `HiveTryPage`), `web/public/icons.svg`
- Test: `web/src/shared/ui/Button.test.tsx`, `web/src/shared/ui/guide.test.ts`

**Interfaces:**
- Produces: `Button(props: { icon?: string; children?: JSX.Element; label?: string; kind?: 'raised' | 'gold' | 'red' | 'quiet'; shape?: 'pill' | 'tile' | 'round'; href?: string; pressed?: boolean; disabled?: boolean; sfx?: string; ref?; onClick?: (e: MouseEvent) => void; type?: 'button' | 'submit' })`. `label` is the name for screen readers when there is no text (then required, also its `title`). `tile` is icon over text (66 × 58), `pill` icon beside text (at least 44 high), `round` icon alone (46). With `href` it is the router's `A`. Icons added: `menu`, `funnel`, `search`, `cloud-off`, `chevrons-right`.

- [ ] **Step 1: Write the failing tests**

```tsx
test('a button without text has a name', () => {
  render(() => <Button icon="menu" shape="round" label="More" />);
  expect(screen.getByRole('button', { name: 'More' }).title).toBe('More');
});
test('a button that leads somewhere is a link', () => { /* in a Router: href="/crates" gives role link with that href, and class ui-btn */ });
test('pressed and disabled are told', () => { /* pressed -> aria-pressed="true"; disabled -> no onClick on click */ });
test('it carries its own sound', () => { /* sfx="open" -> data-sfx="open"; none -> no attribute */ });
```

`guide.test.ts`: every `*.tsx` (without tests) in `shared/ui/` and `shared/page/` has a heading `` ### `Name` `` in `docs/ui-style.md`, and `UiPage.tsx` imports it. It also checks the CSS files there: every class starts with `ui-`, no `#rrggbb` outside `tokens.css`, no `@media (max-width` or `(min-width`, and each file with `animation` has `prefers-reduced-motion`.

- [ ] **Step 2: Run to see them fail** — `pnpm exec vitest run web/src/shared/ui`
- [ ] **Step 3: Implement.** Raised: gradient `--ui-raised-top` to `-bottom`, 1 px line, `0 4px 0 var(--ui-edge)` with `--ui-shadow` and `--ui-shine`; gold with the gold variables. Pressed down (`:active`): 3 px lower with a 1 px edge, in `--ui-t-press`. Quiet: no surface, underlined on hover. Focus: 2 px `--ui-accent`, 2 px away. Compare with `Crates` and `Hub`.
- [ ] **Step 4: The development page.** `UiPage`: a list of sections by component, switches on top for dark and light, and for German (`setLang`); each section shows every kind and state. Sections are one array `{ name, view }`, so a later task adds one entry.
- [ ] **Step 5: Run to see them pass**, then look at `/dev/ui` in dark and light.
- [ ] **Step 6: Commit** `New look: buttons, and a page for development that shows every part`

---

### Task 4: Cards and the small signs

**Files:** Create in `shared/ui/`: `Card.tsx`, `Signs.tsx`, `FixedValue.tsx`, `Progress.tsx` with CSS; Test: `Signs.test.tsx`, `FixedValue.test.tsx`

**Interfaces:**
- Produces: `Card(props: { as?: 'section' | 'a' | 'div'; href?: string; label?: string; lit?: boolean; edge?: JSX.Element; children })` (`edge`: what lies on its top edge, for the holidays); `Progress(props: { value: number; max: number; label: string })`; `TierBars(props: { tier: number; name: string; size?: number })`; `Stars(props: { n: number; tip?: boolean; size?: number })`; `Badges(props: { first?: string; second?: string })` (names of the two badges when earned; the second lies on the first); `FixedValue(props: { value: string; usual: string; class?: string })`.
- `FixedValue`: the box has the width of `usual` (laid out unseen, `aria-hidden`, digits of equal width); `value` is scaled with `transform: scale(min(1, box / text))`, measured with `ResizeObserver`. The pure part is `fitScale(box: number, text: number): number`.

- [ ] **Step 1: Write the failing tests**

```tsx
test('a longer value gets smaller, never bigger', () => {
  expect(fitScale(60, 60)).toBe(1);
  expect(fitScale(60, 30)).toBe(1);
  expect(fitScale(60, 80)).toBeCloseTo(0.75);
  expect(fitScale(0, 80)).toBe(1); // not laid out yet
});
test('only the value is read out', () => { /* FixedValue value="1:23:45" usual="59:59": the usual one is aria-hidden, text of the rest is 1:23:45 */ });
test('difficulty, stars and badges have names', () => {
  /* TierBars tier=3 name="Hard": role img, name "Hard", three .on; Stars n=2: name "2 of 3 stars" ("2 von 3 Sternen"), with tip also "with a tip" ("mit Tipp");
     Badges first="Flawless" second="Optimal": two images with these names, second after first; none given: nothing rendered */
});
test('progress is told', () => { /* role progressbar, aria-valuenow 59, aria-valuemax 710, aria-label */ });
```

- [ ] **Step 2: Run to see them fail** — `pnpm exec vitest run web/src/shared/ui`
- [ ] **Step 3: Implement**, looking at `Hub`, `Hub-Badges`, `Leaderboard`. Bars: 3 px wide, 2 px apart, heights 6.4 to 16 px, unlit in `--ui-off`.
- [ ] **Step 4: Run to see them pass; add guide entries and sections** (guide test passes)
- [ ] **Step 5: Commit** `New look: cards, stars, badges, difficulty, progress and values that keep their size`

---

### Task 5: Switches, sliders, fields

**Files:** Create in `shared/ui/`: `Choice.tsx`, `Toggle.tsx`, `Slider.tsx`, `TextField.tsx` with CSS; Test: `inputs.test.tsx`

**Interfaces:**
- Produces: `Choice<T extends string>(props: { label: string; options: { id: T; name: string; icon?: string }[]; value: T; onChange: (v: T) => void; wide?: boolean })` (the switch on Challenges: a `radiogroup`); `Toggle(props: { label: string; on: boolean; onChange: (on: boolean) => void })`; `Slider(props: { label: string; value: number; min: number; max: number; step?: number; muted?: boolean; text?: (v: number) => string; onChange: (v: number) => void })` (`muted`: drawn grey); `TextField(props: { label: string; value: string; max?: number; placeholder?: string; icon?: string; error?: string; hideLabel?: boolean; type?: 'text' | 'search'; ref?; onInput: (v: string) => void; onEnter?: () => void; onEscape?: () => void })`.

- [ ] **Step 1: Write the failing tests**

```tsx
test('the switch is one group moved through with the arrow keys', () => {
  /* options Daily, Holidays, Rush, value Daily: roles radiogroup/radio, only the chosen one has tabIndex 0;
     ArrowRight calls onChange('holidays') and focuses it; ArrowLeft on the first goes to the last */
});
test('a toggle and its sound', () => { /* role switch, aria-checked, click calls onChange(!on), uiSoundFor(button) is 'toggle' */ });
test('a slider tells its value in words', () => { /* value 0.5, text => '50 %': role slider, aria-valuetext '50 %'; input to 0.6 calls onChange(0.6) */ });
test('a field with a fault says so', () => { /* error="Too short": aria-invalid, aria-describedby points at the text */ });
test('Enter and Escape in a field', () => { /* each calls its handler once; Escape does not reach document */ });
```

- [ ] **Step 2: Run to see them fail**
- [ ] **Step 3: Implement**, looking at `Hub-Daily` (switch: 44 px buttons in a sunken strip with 4 px), `Settings` (toggle 64 × 36, slider), `Settings-Account-Naming` (field). A field's font is at least 16 px (iOS zooms in otherwise).
- [ ] **Step 4: Run to see them pass; guide and sections**
- [ ] **Step 5: Commit** `New look: switch, toggle, slider and text field`

---

### Task 6: The bar with two handles

**Files:** Create `web/src/shared/ui/RangeBar.tsx`, CSS; Test `RangeBar.test.tsx`

**Interfaces:**
- Produces: `RangeBar(props: { label: string; fromLabel: string; toLabel: string; stops: { name: string; colour?: string; icon?: string }[]; value: [number, number]; onChange: (v: [number, number]) => void })`, stops counted from 0; `rangeName(stops, value): string` ("Medium to Expert", one stop alone "Large"; German "Mittel bis Experte").
- It takes over how `shared/DifficultyRange.tsx` handles pointer and keys (nearest end, both on one stop, ends never pass). `DifficultyRange` itself stays for today's pages until step 3.

- [ ] **Step 1: Write the failing test**

```tsx
test.each([
  [[1, 3], 0, [0, 3]], [[1, 3], 4, [1, 4]], [[2, 2], 0, [0, 2]], [[2, 2], 4, [2, 4]], [[1, 3], 2, [2, 3]],
])('from %j a press on stop %i gives %j', (value, stop, want) => { /* slot of 460 px at x 0 (getBoundingClientRect mocked), 5 stops, pointerdown on the stop */ });
test('any number of stops', () => { /* 6 stops, press at the far right gives [.., 5] */ });
test('keys move one end and never past the other', () => { /* value [1, 1]: fromLabel input to 2 gives [1, 2]; value [1, 3]: fromLabel input to 4 gives [3, 3] */ });
test('its value in words', () => { expect(rangeName(TIERS, [1, 3])).toBe('Medium to Expert'); expect(rangeName(SIZES, [2, 2])).toBe('Large'); });
```

- [ ] **Step 2: Run to see it fail**
- [ ] **Step 3: Implement**, looking at `Hub-Endless` and `Hub-Endless-Options`. Two unseen `input type="range"` serve keyboard and screen readers. Handles 36 px in a 44 px bar.
- [ ] **Step 4: Run to see it pass; guide and section**
- [ ] **Step 5: Commit** `New look: the bar with two handles, for any stops`

---

### Task 7: What opens over a page: menu and drawer

**Files:** Create in `shared/ui/`: `overlay.ts`, `Menu.tsx`, `Drawer.tsx` with CSS; Test: `overlay.test.tsx`

**Interfaces:**
- Produces: `useOverlay(o: { el: () => HTMLElement | undefined; opener?: () => HTMLElement | undefined; onClose: () => void; modal?: boolean; tapOutside?: boolean })` (a stack: only the top one hears Escape and taps outside; `modal` keeps Tab inside and makes `#app`'s other content `inert`; on close, focus goes back to `opener`); `overlayOpen(): boolean`; `Menu(props: { anchor: HTMLElement; label: string; onClose: () => void; children })` (at its button, below it, above when there is no room, always 12 px inside the window); `Drawer(props: { label: string; onClose: () => void; children })` (from the bottom, at most 85 % high, scrolls inside, closes with a drag down of 80 px too); `MenuItem(props: { icon?: string; children; hint?: string; red?: boolean; disabled?: boolean; onClick: () => void })`; pure `placeMenu(anchor: DOMRect, menu: { width: number; height: number }, win: { width: number; height: number }): { left: number; top: number; above: boolean }`.
- Both are rendered with `Portal` into `document.body`. An Escape `repeat` closes nothing (as `closesHelp` today). Opening sounds `open`, closing `close`.

- [ ] **Step 1: Write the failing tests**

```tsx
test('Escape closes only the one on top, and focus goes back', () => {
  /* open a Drawer from button A, inside it a Menu from button B: Escape closes the menu, focus on B, the drawer stays; Escape again closes the drawer, focus on A */
});
test('a held Escape closes one, not all', () => { /* the second keydown has repeat: true */ });
test('a tap outside closes, a tap on the opener closes and does not open again', () => {});
test('Tab stays in a modal one', () => { /* from the last button to the first, Shift+Tab back */ });
test('a menu finds its place', () => {
  const win = { width: 390, height: 844 };
  expect(placeMenu(new DOMRect(332, 44, 46, 46), { width: 250, height: 300 }, win)).toEqual({ left: 128, top: 102, above: false });
  expect(placeMenu(new DOMRect(332, 700, 46, 46), { width: 250, height: 300 }, win)).toEqual({ left: 128, top: 388, above: true });
  expect(placeMenu(new DOMRect(4, 44, 46, 46), { width: 250, height: 300 }, win).left).toBe(12);
});
```

- [ ] **Step 2: Run to see them fail**
- [ ] **Step 3: Implement.** The menu's right edge is the button's, 12 px from it, then pushed inside the window. Look at `Hub-More`, `Hub-Workshop-Menu`, `Crates-Drawer`. Reduced motion: fade only.
- [ ] **Step 4: Run to see them pass; guide and sections** (with a drawer that opens a menu)
- [ ] **Step 5: Commit** `New look: menu and drawer; Escape closes what is on top`

---

### Task 8: Dialogs and questions

**Files:** Create in `shared/ui/`: `Dialog.tsx`, `Question.tsx` with CSS; Test: `Dialog.test.tsx`

**Interfaces:**
- Consumes: `useOverlay`, `Button`.
- Produces: `Dialog(props: { label: string; title?: JSX.Element; picture?: JSX.Element; actions?: JSX.Element; width?: number; full?: boolean; role?: 'dialog' | 'alertdialog'; onClose?: () => void; children })` (upright the picture on top, centred; in `phone-side` the picture at the left; `full`: the whole screen in `phone` and `phone-side`; with `onClose` a round cross, Escape and the veil close it; without, only its buttons); `ask(q: { title: string; text?: string; picture?: JSX.Element; yes: string; no: string; yesIcon?: string; danger?: boolean }): Promise<boolean>`; `QuestionHost()` (rendered once in `App.tsx`).
- `ask`: role `alertdialog`; focus starts on `no` when `danger`, else on `yes`; Escape is no. Questions asked meanwhile wait in line.

- [ ] **Step 1: Write the failing tests**

```tsx
test('a question answers with what was pressed', async () => { /* yes -> true, no -> false, Escape -> false */ });
test('two questions come one after the other', async () => {
  /* const a = ask({title:'A',…}), b = ask({title:'B',…}): only A is shown; answer yes; then B is shown; answer no; [await a, await b] is [true, false] */
});
test('only what cannot be undone is red, and the safe answer has the focus', () => { /* danger: yes has ui-red, no has focus */ });
test('a dialog without onClose stays', () => { /* no cross, Escape does nothing */ });
test('its name and its title belong together', () => { /* aria-labelledby or aria-label gives the name; aria-modal true */ });
```

- [ ] **Step 2: Run to see them fail**
- [ ] **Step 3: Implement**, looking at `Ask-Account` with `-Side` and `-Desktop`, and `Ask-Failed`. Width 350 px by default, never wider than the window less 24 px; content scrolls, title and actions stay.
- [ ] **Step 4: Run to see them pass; guide and sections**
- [ ] **Step 5: Commit** `New look: dialogs, and questions in place of the browser's own`

---

### Task 9: Messages at a button

**Files:** Create `web/src/shared/ui/Bubble.tsx`, CSS; Test `Bubble.test.tsx`

**Interfaces:**
- Produces: `Bubble(props: { icon: string; kind?: 'tip' | 'bad' | 'plain'; children; action?: { name: string; onClick: () => void }; onClose: () => void; point?: 'down' | 'up' | 'left' | 'right'; at?: number; live?: 'polite' | 'assertive' })`: `role="status"` (`alert` with `assertive`), a cross named "Close message" ("Meldung schließen"), a small tip that points at its button, `at` px along that side. It is placed by whoever shows it (absolute, over the board) and never takes the focus.

- [ ] **Step 1: Write the failing test** — it is read out politely by default; the cross calls `onClose` once and sounds `close`; the action calls only its own handler; opening it leaves `document.activeElement` as it was.
- [ ] **Step 2: Run to see it fail**
- [ ] **Step 3: Implement**, looking at `Crates-Tip`, `Crates-Stuck`, `Hive-Tip`. Edge in `--ui-accent-text` (tip), `--ui-danger-text` (bad) or `--ui-panel-line`.
- [ ] **Step 4: Run to see it pass; guide and section**
- [ ] **Step 5: Commit** `New look: messages as bubbles`

---

### Task 10: Pim, loading, errors, empty lists

**Files:** Create in `shared/ui/`: `Pim.tsx`, `StateCard.tsx`, `Loading.tsx` with CSS; Test: `StateCard.test.tsx`, `Loading.test.tsx`

**Interfaces:**
- Consumes: `Card`, `Button`; `drawPlayer`, `setDeco`, `deco`, `outfit`, `use`, `pixelRatio` of `crates/game/paint.js` (as `Preview` in `crates/Wardrobe.tsx` draws), `outfitChoice` of `crates/state/outfit.ts`.
- Produces: `type Mood = 'idle' | 'happy' | 'shocked' | 'looking'`; `Pim(props: { mood?: Mood; size: number; outfit?: Outfit | null | 'worn'; motion?: 'bob' | 'hop' | 'none'; label?: string })` (`worn`, the default: what the player chose, on a holiday its outfit); `StateCard(props: { mood: Mood; title: string; text?: string; action?: { name: string; icon?: string; kind?: 'gold' | 'raised'; onClick?: () => void; href?: string }; failed?: boolean })` (`failed`: `role="alert"`, else `status`; picture on top, in wide places at the left by a container query from 480 px); `OfflineLine(props: { text: string; onRetry: () => void })` with "No connection" and "Try again" ("Keine Verbindung", "Erneut versuchen"); `Skeleton(props: { width?: string; height: number; round?: boolean })`; `Loading(props: { when: boolean; label: string; shapes: JSX.Element; children: JSX.Element })`; `PimLoading(props: { label: string })`; `late(when: () => boolean, ms = 300): () => boolean`.

- [ ] **Step 1: Write the failing tests**

```tsx
test('loading that ends quickly shows nothing', () => {
  vi.useFakeTimers();
  /* const [on, setOn] = createSignal(true); Loading when={on()}: at 299 ms neither shapes nor label; setOn(false): the children, and the shapes never showed */
});
test('loading that takes longer shows its shapes and says so', () => { /* at 300 ms: shapes with aria-hidden, role status with the label, aria-busy */ });
test('a failure is read out at once, an empty list is not', () => { /* failed -> role alert; else status */ });
test('one button that helps', () => { /* action with onClick -> button; with href -> link; none -> neither */ });
test('the line offers another try', () => { /* "No connection", the text, "Try again" calls onRetry */ });
```

- [ ] **Step 2: Run to see them fail**
- [ ] **Step 3: Implement.** Moods as `drawPlayer` options: idle `{ lookY: 0.3 }`, happy `{ happy: true }`, shocked `{ shock: 1, bang: false }`, looking `{ lookX: 0, lookY: -0.8 }`. Repaint on theme and outfit changes. Look at `States`, `Load-Daily`, `Load-Level`, `Off-Daily`, `Empty-Mine-Desktop`.
- [ ] **Step 4: Run to see them pass; guide** (with which mood when: shocked = something failed, looking = nothing to show, happy = the player can start something) **and sections**
- [ ] **Step 5: Commit** `New look: Pim, one card for errors and empty lists, and quiet shapes while loading`

---

### Task 11: The frame of a page

**Files:** Create `web/src/shared/page/PageFrame.tsx`, `page-frame.css`; Test `PageFrame.test.tsx`

**Interfaces:**
- Consumes: `layout()`, `useBack` of `shared/BackLink.tsx`, `Button`, `Menu`, `MenuItem`.
- Produces: `PageFrame(props: { title: string; mark?: string; back?: BackTo; tabs?: PageTab[]; tab?: string; onTab?: (id: string) => void; more?: MoreItem[]; corner?: JSX.Element; aside?: JSX.Element; children })`, `type PageTab = { id: string; name: string; icon: string; dot?: string }` (`dot`: what the dot means, for screen readers), `type MoreItem = { icon: string; name: string; onClick?: () => void; href?: string; app?: boolean }` (`app`: below the line). `mark` is the small sign at the title ("Beta"). With `aside` the page has two columns in `desktop` and `tablet-side`, and one, `aside` first, elsewhere.
- Tabs: at the bottom in `phone` and `tablet` (at most 560 px wide), at the left edge in `phone-side`, in the bar in `tablet-side` and `desktop`. `role="tablist"`, arrow keys as in `Choice`. Tab changes scroll to the top. The page's end stays clear of the tabs and of `safe-area-inset-bottom`.

- [ ] **Step 1: Write the failing tests**

```tsx
test.each([['phone', 'bottom'], ['tablet', 'bottom'], ['phone-side', 'left'], ['tablet-side', 'bar'], ['desktop', 'bar']])('in %s the tabs are at the %s', (l, where) => { /* window set to that layout; data-place of the tablist */ });
test('Back is there in every layout and leads back', () => { /* a link with the parent's name; from another page of the app the history is used (as BackLink.test.tsx) */ });
test('the dot is told, not only shown', () => { /* tab with dot="Today’s challenge is waiting": it is part of the tab's name */ });
test('More holds the two groups and closes after a choice', () => {});
test('turning the device keeps the tab and what is in it', () => { /* the child's state (a counter) survives phone -> phone-side */ });
```

- [ ] **Step 2: Run to see them fail**
- [ ] **Step 3: Implement**, looking at `Hub`, `Hub-Side`, `Hub-Tablet-Side`, `Hub-Levels-Tablet`, `Hub-Desktop`, `Settings-Side`. The DOM is the same in every layout and only CSS (`[data-layout]`) moves it, so children are never made anew. Tab names: `FixedValue`'s scaling (`fitScale`), so "Herausforderungen" fits at 360 px; its size never goes below 11 px, then the name takes two lines.
- [ ] **Step 4: Run to see them pass; guide and a section** that shows a whole example page at `/dev/ui?page`
- [ ] **Step 5: Look at `/dev/ui?page`** at 360 × 640, 390 × 844, 844 × 390, 820 × 1180, 1180 × 820, 1440 × 900, in German too: no cut name, nothing under the tabs.
- [ ] **Step 6: Commit** `New look: the frame of a page, for the games' overviews and the app's own pages`

---

### Task 12: The holidays on a card's edge

**Files:** Create `web/src/shared/page/HolidayEdge.tsx`, CSS; Test `HolidayEdge.test.tsx`

**Interfaces:**
- Consumes: `holiday()` of `shared/holiday.ts` (already null when decorations are off), `Card`'s `edge`.
- Produces: `HolidayEdge(props: { on?: HolidayId | null })`: inline SVG over the top edge of a card, `aria-hidden`, `pointer-events: none`, as wide as the card without being stretched (a pattern repeated along it); `HolidayTop()`: the lights along the top of a page at Christmas, nothing on other holidays; variables `--ui-holiday-top`, `-bottom`, `-line` set by `data-holiday` for a holiday's own card.

| Holiday | On the edge | Its card |
|---|---|---|
| `christmas` | snow with drips | blue (`Hub-Christmas`) |
| `easter` | grass and flowers | green (`Hub-Easter`) |
| `halloween` | cobweb in the left corner, a spider on its thread | purple-orange (`Hub-Halloween`) |
| `newyear` | a paper garland of stars | midnight blue |
| `carnival` | paper streamers | violet |
| `valentine` | a chain of small hearts | rose |
| `aprilfools` | nothing | as on other days |

- [ ] **Step 1: Write the failing test** — for each holiday of `HOLIDAYS` an edge is drawn, `aprilfools` and null draw nothing; it is `aria-hidden`; the text colours stay at 4.5 : 1 or better on each holiday card, dark and light (`contrast` moved from `tokens.test.ts` to `web/src/test/contrast.ts`).
- [ ] **Step 2: Run to see it fail**
- [ ] **Step 3: Implement.** At most 24 px above the card and 14 px into it, so no text is covered. The spider swings slowly, the lights glow in turn; both stand still with reduced motion. What moves behind the page stays `Festive`.
- [ ] **Step 4: Run to see it pass; guide** (*Holidays*, *Adding a holiday*) **and section** with a switch between the holidays
- [ ] **Step 5: Commit** `New look: the holidays on the edge of a card`

---

### Task 13: The round at the end

- [ ] **Step 1:** Run `pnpm typecheck`, `pnpm exec vitest run web/src`, `pnpm build`. Expected: all pass; `/dev/ui` is not in the build (`grep -r "ui-page" dist` finds nothing).
- [ ] **Step 2:** Repeat Task 1, Step 1, and compare once more: today's pages are unchanged.
- [ ] **Step 3:** Go through `/dev/ui` with the keyboard alone, with reduced motion, in dark and light, in German, at 360 × 640 and 1440 × 900. Put what is wrong right, with a test where one can hold it.
- [ ] **Step 4:** Read `docs/ui-style.md` as someone who has to add a page with a list and an empty state: every part needed is named, with its file. Add what is missing.
- [ ] **Step 5: Commit** what came of it, and show the owner `/dev/ui`.
