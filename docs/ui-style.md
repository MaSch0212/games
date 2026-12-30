# How the app looks: the style guide

For whoever adds or changes something players see. The approved screens are on the owner's canvas,
[Games UI rework](https://claude.ai/artifact/GeiV5mbTFCLXJK8BX8Cg1Z) (an agent in a session of the owner reads it with the
claude-artifacts tools); why it is as it is stands in [the design](superpowers/specs/2026-12-23-ui-rework-design.md), what each
screen does in [its second part](superpowers/specs/2026-12-23-ui-rework-screens.md).

To see every part in all its states: run the app in development and open **`/dev/ui`**.

## What it looks like

Lively and a bit playful, not like an ordinary app. Buttons stand up from the page and go down when pressed; surfaces have
a soft gradient, lighter at the top; Pim turns up where he adds something. At the same time there is little on the screen at
once: the game or the next thing to do is the largest, everything rarely needed is behind More.

| Do | Don't |
|---|---|
| One gold button on a screen: the thing most players want next | Several gold buttons side by side |
| Raised buttons with an icon, and text where there is room | Flat text links as buttons, boxes in boxes |
| Rarely used things in More | A row of six icons nobody can tell apart |
| Free space around the board | A bar, a hint or a status line that takes room from the board |
| A control as wide as it needs to be | A slider or a button across a whole desktop |

## Colours

All of them are variables in `web/src/styles/tokens.css`, and only there: no component has a colour code of its own.
What stands under every page (its glow, the scroll rules, plain links and buttons) is `web/src/styles/base.css`; everything
else is in the sheet beside its component, which imports it.

| For | Variables |
|---|---|
| Text | `--ui-text`; sentences below a title `--ui-text-2`; small print and units `--ui-muted` |
| Text and icons that mean something | `--ui-accent-text` (the thing to do or chosen), `--ui-ok-text`, `--ui-info-text`, `--ui-danger-text`, `--ui-help-text` (what explains) |
| Fills | `--ui-accent`, with `--ui-on-accent` on it. Never as the colour of text: it cannot be read on light |
| Page | `--ui-page` (its glows over `--ui-bg`), also behind what fills a phone's screen as a page of its own (the help); `--ui-bg` alone is the plain colour |
| Raised (buttons) | `--ui-raised-top`, `-bottom`, `-line`, on `--ui-edge` |
| Gold (the main button, the open tab) | `--ui-gold-top`, `-bottom`, `-line`, `-edge` |
| Red (only what cannot be undone) | `--ui-red-top`, `-bottom`, `-line`, with `--ui-on-danger` |
| Alarm (a tool that says something is wrong) and its message | `--ui-alarm-top`, `-bottom`, `-line`, `-edge`; `--ui-bad-top`, `-bottom`, `-line` |
| Card | `--ui-card-top`, `-bottom`, `-line`; the one that matters most `--ui-card-lit-top`, `-bottom` |
| Panel (dialog, menu, drawer, message) | `--ui-panel-top`, `-bottom`, `-line`, over `--ui-veil` (`-menu`, `-drawer`: lighter) |
| Sunken (field, groove of a switch) | `--ui-sunken`; a switch's knob `--ui-knob-top`, `-bottom` |
| A game beside the others | its icon `--ui-game-<id>`; the ring round it that fills `--ui-ring-<id>`, as bright in light and never text |
| A small drawing of a screen that is not chosen | `--ui-figure`, `--ui-figure-line` |
| The line about the connection | `--ui-note-…` |
| Difficulty | `--ui-tier-1` Easy to `--ui-tier-5` Master, unlit `--ui-off`; beyond Master `--ui-tier-extreme` and `--ui-tier-unfair`, `-text` where they are text or a sign alone |
| What is set | `--ui-range-text` the names a RangeBar covers, `--ui-set-text` a line that says what is set |
| Stars and badges | `--ui-star`, `--ui-star-tip` (with a tip: silver), each with its `-line`; one not earned `--ui-star-empty`, `-line`; `--ui-badge`, `--ui-badge-top`; a badge as a small sign beside its count `--ui-badge-text` |
| The numbers of the level in play | `--ui-values-top`, `-bottom` |
| The podium | `--ui-step-1-…` gold to `--ui-step-3-…` bronze (`top`, `bottom`, `ink` for the place on it), `--ui-crown` |
| An achievement's medal and its dots (`achievements/Medal.tsx`, `medal.css`), the same in both themes | `--ui-medal-gold-1`, `-2`, `-edge`, `-ink`, also `-silver-`, `-bronze-`; not earned yet: `--ui-medal-none-…` with `-line` |

Text needs 4.5 : 1 on whatever it stands on; `web/src/styles/tokens.test.ts` checks every pair. A new surface or text colour is
added there too. A colour never says something alone: there is an icon, a shape or a word with it.

**Light** is other values of the same variables. A component has no rule of its own for light. Pictures of levels show the
light board there.

## Type, spacing, corners, shadows

- The device's own font. Sizes: `--ui-f-small` 14, `--ui-f` 16, `--ui-f-card` 18, `--ui-f-dialog` 22, `--ui-f-page` 27 px. Nothing that has to
  be read is smaller than 14, except the names under icons (13).
- Weights: 500 for sentences, 600 for labels, 700 for a card's title and numbers, 800 for the title of a page or dialog.
- Numbers that change have digits of equal width (`font-variant-numeric: tabular-nums`).
- Space: `--ui-s1` to `--ui-s6` (4, 8, 12, 16, 20, 28 px). Between cards on a phone 14 to 16, on larger screens 20.
- Corners: `--ui-r-tile` 14 for tiles and square buttons, `--ui-r-card` 20, `--ui-r-panel` 24, `--ui-r-round` for pills and round buttons.
- A raised thing: gradient, 1 px line, `0 4px 0` edge (cards 5 px), `--ui-shadow`, `--ui-shine`.
- What can be pressed is at least `--ui-tap` (44 px) high and wide.

## Layouts

| Layout | When | Tabs |
|---|---|---|
| `phone` | narrower than 600 px | at the bottom |
| `phone-side` | wider than high, lower than 500 px | at the left edge |
| `tablet` | 600 to 999 px | at the bottom |
| `tablet-side` | 1000 to 1279 px | in the bar on top |
| `desktop` | from 1280 px | in the bar on top |

`web/src/shared/layout.ts` alone decides: `layout()` for pages, `playLayout()` for play areas and editors (with touch never
`desktop`; with a mouse `desktop` from 1000 px). In CSS the same stands on `<html>`: `[data-layout="phone"]`, `[data-play="desktop"]`. A
component has no `@media (max-width: …)`; if it depends on its own width, it uses a container query.

Two columns in `tablet-side` and `desktop`, one elsewhere. The smallest phone is 360 × 640.

## Rules

1. **Nothing moves because of a text.** What changes sits in a box of fixed size (`FixedValue`); a longer text gets smaller.
2. **Back is always visible**, top left, in every layout and for either hand.
3. **Opening something never loses the level.** Settings, Achievements and Leaderboard lie over it.
4. **Messages lie over the board** as a bubble at their button, can be closed, and come back with that button.
5. **Controls are not stretched** to fill a large screen.
6. **Players without a username do not exist for others**: in no list, no place, no count.
7. **Light is only other values.**
8. **Holidays follow the recipe** below and cover no button and no number.
9. **Reduced motion**: nothing moves by itself; things appear or fade in.
10. **Readable and reachable**: contrast, 44 px, keyboard with a visible focus, names for screen readers.
11. **No `alert`, no `confirm`**: `ask()`.
12. **Every new thing is heard**: a button taps by itself; `data-sfx` where it opens, closes or is chosen ([audio.md](audio.md)).
13. **English and German** for every text.

And: **share.** What a second game or page needs moves to `web/src/shared/`. A shared component never asks which game it is in;
the game hands over its words, colours, pictures or a component for a slot.
- **No shadow and no outline is ever cut off.** A box that scrolls or clips (`overflow`) needs a padding as wide as the shadows in it (16 px at the
  sides, 20 px below, 6 px above for the focus outline) and the same as a negative margin, as `.ui-dialog-text` does. Where a card has to clip,
  what is in it draws its focus outline inside (`outline-offset: -3px`). Check with `cutOff()` in `web/src/shared/dev/cut-off.ts`: it lists what is cut.
- **No word is cut between two letters.** A long word gets smaller, soft hyphens (`\u00AD`) or the next line (what stands beside it goes below); plain `overflow-wrap` is only for names players type.
- **A grid of a fixed size that holds a picture sized in percent** needs `grid-template: 100% / 100%`: an automatic row takes an svg's default height of 150 px, and a circle becomes an oval.

## Motion

- A button goes down in `--ui-t-press`. Menus, dialogs and messages come in `--ui-t-in`, rewards pop with `--ui-ease-pop`.
- Where one of a row of buttons is chosen (a page's tabs, `Choice`), the highlight slides from the last choice to the new one:
  `slides()` in `web/src/shared/ui/slide.ts`. A new row of that kind uses it too.
- Things in a list may come one after the other, 40 ms apart, no more than ten of them.
- What moves by itself (Pim bobbing, a dot that waits) is small and slow, and never next to what has to be read.
- Every file with an `animation` has a `prefers-reduced-motion` part that takes the movement out and leaves the end state.

## Holidays

The recipe, the same for every holiday and page:

1. one thing on the edge of the first card (at Christmas snow on every card of the home page);
2. one thing behind the page (`shared/Festive.tsx`), less of it behind a board;
3. a card in the holiday's colour for its levels;
4. Pim in his outfit;
5. in a level only the board is dressed up.

All of it is off when the player turned decorations off in the settings.

## Words

- Short and plain; say what the player can do now. "This level didn't load" and "Try again", not what went wrong inside.
- A button says what it does: "Share for good", not "OK". A question's two buttons can be understood without reading the text.
- No exclamation marks except for something won. No blame.
- English and German in the same commit (`createI18n`). German is up to half as long again: look at it.
- A date has the day first in English too ("23 December", "21 – 27 Dec"): `formatDate` and `formatDateRange` (`crates/dates.ts`), or `dateLang(lang)`
  (`shared/i18n.ts`) in place of `lang` where a date is written. Numbers keep `lang`.

## Parts

One heading for each file in `web/src/shared/ui/`, `page/`, `play/`, `hub/` and `edit/` (a test checks it). Those of the home page
(`web/src/home/`) that a new game shows up in stand here too: `GameArt`, `GameTile`, `GameIcon`, `EditGames`.

### `Button`

Everything that is pressed. `kind`: `raised` (the usual one), `gold` (one on a screen), `red` (cannot be undone), `quiet` (matters
least, never the only way out). `shape`: `pill` (icon beside text), `tile` (icon over text: the tools of a play area), `round` (icon
alone, needs `label`). With `href` it is a link. `popup` and `expanded` for one that opens a menu or dialog; `pressed` for a tool that
stays on. `keys` names its key, shown only where a play area has a keyboard. A whole card that leads somewhere is a `Card`, not a button.

### `Card`

What belongs together. `lit` for the one that matters most on the page (at most one). With `href` the whole card is the link; then it
holds no other button. Cards do not lie in cards: inside, use space or a line.

### `Signs`

`TierBars` (difficulty), `Stars`, `Badges`: always these, never a game's own. The names come from the game; the badges are handed
over by name only when earned, the harder one second. A star has a dark outline, one not earned is only an outline.

### `FixedValue`

Every value that changes while it is looked at. `usual` is the longest common one ("59:59", "9,999"); a longer one is drawn smaller.
`FitLine`, in the same file, is for a title whose words change with the day (a holiday's greeting): one line, smaller when it is longer, two lines only at 14 px.
With `cut` also for a name that must stay on one line (the podium): at its `least` size it ends in "…", the whole name is its `title`.

### `Progress`

How far something is, with a `label`. Beside it stands the number ("59 of 710"), the bar alone is not enough.
Begun is seen: however small the share, there is a rounded piece.
The statistics' bars are `Bars` (`stats/charts.tsx`): a row with an `onClick` is a button with a chevron, one without leads nowhere.

### `Choice`

One of two to four, all visible: the parts of a tab, the scope of a list. More than four, or long names: a `Menu`. `wide` across a phone's
page, in parts of the same width whatever stands in them; `columns` in rows of so many (outfits). For the tabs of a page use `PageFrame`.
`gold` (the chosen one filled in gold) for a setting and the halves of the help. A filter, or the views of an
overview's tab, stand on a page that has its gold button already: without.

### `Toggle`

On or off, taking effect at once. Its words stand left of it in the row; `label` repeats them for screen readers.

### `Slider`

A value set by dragging, at most 420 px wide. `text` puts it in words ("50 %"); `muted` draws it grey while something else switches it off; `onEnd`: let go.

### `TextField`

A line to type. `error` stands below it. With `onEscape`, Escape ends the typing and closes nothing around it.
`lines` makes it a box for a longer text, that many lines high, where Enter begins a new line.

### `UsernameField`

The field to choose or change the username, with Save, what is wrong with a name, Remove for who has one, and its cross in the corner of the card
around it, flat, or raised (`cross`) in a row with the name as in the settings (`web/src/shared/UsernameField.tsx`). The settings, the leaderboard and the question on the home page use it; whoever opens it by a
button gives the input the focus.

### `SignInButtons`

One link per provider (`web/src/shared/account-ui.tsx`), `SignInLink` for a single one. They come back to the page or level they were pressed on;
`SignInNotice` then says how it went. `sure` asks first where leaving would end something that is not saved.

### `RangeBar`

From one stop to another: difficulties, sizes. Any number of stops up to about seven, each with a colour (`var(--ui-tier-3)`) or an
icon. One stop alone is a range too. The ring of the keyboard lies round the handle the keys move. Its value in words comes from `rangeName`. `whole` gives it one word for everything ("All").

### `Menu`

At the button that opens it, for what is rarely needed (More) and for one choice from many (`checked`). Items are `MenuItem`, groups are
parted by `MenuLine`. A few settings at a button (a filter): the same with `role="dialog"`. On a phone too: a menu, not a drawer, for
up to about eight items. One that grows without end (the weeks): `MenuList` in it, which draws only what is in view. Its button gets a gold line and stays as bright as it is, a tap on it closes the menu again. Where it fits on neither side of its button, it takes the side with more room and its list scrolls; it never covers the button. It opens below its button, else above, else beside it, and goes along when the device is turned. Its right edge is its button's; a wide one may say where its left edge goes (`start`).
Over a board it takes `veil={false}`: the board stays as bright as it is, and a tap beside the menu still only closes it.

### `GamePicker`

Choosing a game, wherever a page shows one at a time (Leaderboard, Achievements, Statistics): a button with the open game, and all of them in a panel
below it, in a `Drawer` on phones and upright tablets. The page hands over the entry for everything (`all`), the games with a short `value` each (its
words for screen readers in `says`) and what is chosen; a `value` that is no game shows `all`. The picker does the rest: favorites first, hidden games
last, a search from nine games on (then the panel is 720 px wide with three columns and begins where its button does, if there is room; else 380 px),
the page back at its top after a choice. All four arrow keys go along the list, whatever the columns, and from its end to its start. `open` and `onOpen` only where something else opens it too.
Tabs are for at most four fixed things; games grow in number, so they are never tabs. A second button beside it (a game's boards) is a `Button` with
the class `ui-picker-button`, its name in a `FitLine` with `cut` and the icon `chevron-down` with `ui-i ui-picker-more`.

### `GameArt`

The picture that stands for a game: `icon` (square, the same dark and light) or `cover` (16:9, one for each). It fills the box it is put in and takes
over its corners. A game without a picture shows its line icon on its own colour, so a new game is complete without one.

### `GameTile`

A game on the home page from the tablet on: cover, name, how far the player is, and today's challenge. Two links, no more: the upper part opens the game,
the lower line today's challenge. Six in a row on a desktop, five on a tablet on its side, four on an upright one; up to five games are drawn larger.
The numbers of the bar stand in its tooltip and in the words for screen readers.

### `GameIcon`

A game on the home page of a phone: its icon, its name, and a sign for today's challenge (a tick, "!" while it waits, nothing while there is none; its
words are in the link's name). Four in a row upright. The name may be 13 px and take two lines; one long word needs soft hyphens in `games.json`.

Until all is known the home page lays out its content unseen and draws the shapes over it: what comes has its size from the start, and nothing
moves. All of the page with made-up games: `/dev/ui?home=24` or `?home=5` (`&wait`, `&solved`, `&edit`).

### `EditGames`

The home page's edit view (`/#edit`): a star and an eye for every game, both 44 px. A tap counts at once, but no game changes its place before the view
is closed, so nothing moves under the finger. A hidden game is dim, its name stays readable. Done and the way back do the same.

### `Drawer`

From the bottom of a phone, over what is there: tools and numbers of a play area, a list too long for a menu. In a play area or an editor on a phone
on its side it comes from the edge at the tools (left for the left-handed), as high as the screen, so the board stays in view: `drawer.css` does that for
every drawer. It has no grip there, so what is in it needs a cross at the top right. `--wide` is its content's width (382 px). When it closes it slides out the way it came (`leave.ts`): only its picture, the page is in reach at once. On larger screens the
same things have their place on the page or in a menu.

**Both, and dialogs, lie on one stack** (`shared/ui/overlay.ts`): Escape, Tab and a tap beside it (on its veil) belong to the one on top, and the focus goes
back to what opened it. Only the notice of something earned (`achievements/Toast.tsx`, marked `data-ui-above`) lies over them all: it stays in reach,
and Tab leads into it and back. Whoever listens to keys on the page itself asks `overlayOpen()` first. A new part that lies over the page
uses `useOverlay` and brings a veil, never its own listeners. **What a caller hands over is made once**: a part that shows it only when
it is there uses `Slot` (`shared/slot.tsx`), not `<Show when={props.x}>{props.x}</Show>`.

### `Dialog`

For what needs the whole attention: won, help, a form. `picture` on top (at the left on a phone on its side), `actions` with the main button
**last**. Without `onClose` only its buttons end it; `veil={false}` where a tap beside it must not close it (Escape still does). `full` fills a phone's screen, `text="start"` for longer texts.
A text too long for the screen scrolls and fades out above the buttons by itself, until its end is reached.

### `HelpBook`

A game's help (`shared/HelpBook.tsx`): topics with cards, each a scene, its words or steps. On a phone the list first, then the card; elsewhere
the list beside it. A game hands over its topics and never asks for the layout. Purple (`--ui-help-text`) is the colour that explains: the step
one is on. A scene shows a move that does not work with a red cross in its corner (`ui-help-no`, in a positioned box). With `contents` and `closable` it is the help a player opens; without them the game opened it: no list, no cross, Skip (or Escape) and
a last button that starts the level. A setting on a card is a `HelpSwitch`. How its words are written: "A game's help" in `README.md`. A scene fills its box and draws what glows at its edge inside it.
In the foot stand Back, a dot for each step and Next; where the dots have no room, "3 / 12" stands there.

What a game opens by itself waits for the first start's dialogs (`firstStartDone()` in `shared/BetaNotice.tsx`), so they come one after the other.
`MuchNew` asks before a level with much that is new; `BetaNotice` comes once per game in beta. Both are a `Dialog` that a tap beside it does not close.

### `Question`

`await ask({ title, text, yes, no })` before something is done, in place of `confirm`; to only tell something, a `Bubble`. The buttons say what
happens (`yesIcon`, `noIcon`). Title and text stand at the left. `danger` only for what cannot be undone. Do not ask when it can be undone: do it, and offer the way back.

### `FeedbackDialog`

A bug or an idea, which becomes a public issue on GitHub (`shared/FeedbackDialog.tsx`, once in the app). `openFeedback({ place, game, level, state })` opens it; a way to it is
only shown while `feedbackOn()`. It always says that everyone can read it, under which name, and all that is sent along. What was typed stays until it is sent.

### `Bubble`

A message about the board or a button, over the board, never beside it (nothing moves). `tip`, `bad` (stuck, not possible), `help` (what a sign means)
or `plain`; one short text, at most two `actions`. `good` (something is ready) has no cross: it goes by itself after a few seconds. It never takes the focus and is read out by itself.
`flow` puts the icon into the text's first line, for a longer text in a narrow bubble (Hive's tips). What has to be answered is a `Question`.

### `Something earned`

The pop-up of an achievement or an outfit (`achievements/Toast.tsx`, pushed with `achievements.push`), and of how signing in went where the page has no
place for it (a notice with a `tone`: a plain icon, no medal, no fanfare), nothing else: five seconds, one after the
other, over everything. All of it is the link, the cross closes it, and it waits while the mouse or the focus is on it. Its edge and the line with
the time left have the medal's colour (`--ui-medal-…`). It keeps clear of the way back: below it on a phone, below the bar on larger screens, on a page as in a
level. On a phone on its side it is below the way back on a page, beside it in a level. Over a dialog in the middle it goes as high as it can. In Jewels it comes from the bottom, over Pim's
ledge: at the top it hid the goals and the first row.

### `VolumeRow`

A sound channel in the settings, at the first start and in an announcement about sound (`shared/VolumeRow.tsx`): speaker, name, volume, slider. Muted it keeps its volume in grey.

### `What's new`

An announcement is a card in `NewsDialog` (`shared/WhatsNew.tsx`), filled from `NEWS`: picture (an image, games' covers, or one drawn for it: `scene`), title, date, text, points, a blue line for some players only
(`note`), the sound effects' and music's `VolumeRow`s (`sound`), a choice, a button. Several have one size, so Next stays where it is: as high as the largest needs (all of them are laid out unseen), up to
the window; only then the text scrolls.

### `Pim`

He turns up where he adds something: in a dialog, beside an empty list, while a board loads. His mood says what is going on:

| Mood | When |
|---|---|
| `shocked` | something failed |
| `looking` | there is nothing to show, or he waits |
| `happy` | won, or the player can start something |
| `idle` | he is just there |

He wears what the player chose. At most one Pim beside the board's own. His picture has empty room round him (for a hat, a hop): his body is about
half of `size`. `ui-pim-close` on what holds him takes most of it away, beside words.

### `Avatar`

A player in a list or on the podium: the first letter of the name in a round of the name's own colour. The name always stands beside it.

### `StateCard`

In place of what is missing: Pim, one sentence, one button that helps. `failed` with `shocked` when it went wrong ("Try again"); `looking` for a
list with nothing in it; `happy` when the player can fill it himself ("Open the editor"). `large` when it stands alone in place of a whole
play area (`PlayLoad`). `OfflineLine`, in the same file, on top of a page
that still works without a connection.

### `Message`

Something a page has to tell or to ask, as a card at its top: how signing in went, a new version (`shared/UpdateMessage.tsx`, on the home page and the games'
overviews). One at a time, only what was there when the page opened, so nothing moves under a finger (at the first
start also what comes while the sound setup covers the page). `cross` says in words what closing it means; `status` is
news, read out by itself; `look` colours it: `ok`, `bad`, `quiet`. What to do about it stands below, beside it where the card is wide enough.

### `Loading`

Grey shapes (`Skeleton`) as large as what comes, only after 300 ms. `PimLoading` in place of a board. No spinner anywhere.

### `PageFrame`

Every page that is not a board: way back, title, tabs, More, and the page in it. It knows the five layouts; the page does not. `aside` is
what comes first (what to play next): beside the rest on wide screens and on a phone on its side, above it elsewhere. At most four tabs (five fit
only while an old one is on its way out). Beside the rest it stays in sight while the page scrolls; higher than the window, it scrolls by itself.
On a phone a title whose longest word has no room gets smaller by itself. `dot` says in words what waits behind a tab; leave it out while that tab
is open. `picker` takes the place of the tabs: a `GamePicker`, and at most one button beside it. It stands where the tabs do, but on a phone on its side
in the bar, so there is no rail. Settings, Achievements and Leaderboard go into More, or
into `corner` as round buttons where there is nothing else. `icon` stands before the title (only the home page has one).

`over` puts the same frame over a level: it fills a phone, elsewhere it is a dialog of one size, with a cross in place of the way back.

### `AppPage`

The frame of Settings, Achievements and Leaderboard: `PageFrame` with their names, the way to the other two at the top right (in the order Achievements,
Leaderboard, Settings), and `over`. What sticks below the bar there takes `top: var(--head)`, and code that has to know the place reads it from that element: a holiday's lights make it lower.
With a `picker` it needs no `tabs`. `useAppTab` holds the open tab or game, in the address on a page and by itself over a level.

### `BackButton`

The way back. `PageFrame` has it; a play area or an editor places it itself, top left.

### `HolidayEdge`

What a holiday puts on the edge of the page's first card: `<Card edge={<HolidayEdge />}>`. It follows the date and the player's switch by itself;
`on` shows another one. Keep 14 px free below the card's top edge, and 24 px above it. `PageFrame` hangs up `HolidayTop`, the lights at Christmas:
from the bar, or along the window's edge behind the title and below the status bar (`--lights: env(safe-area-inset-top)` on a page whose title has no bar). On a phone it lays `HolidayFoot` on the
tabs: grass with eggs at Easter, two pumpkins at Halloween. The grass is drawn with `shared/grass.ts`.
`<Snow />`, in the same file, is the edge at Christmas only: for the cards beside or below the first one (the home page's), and for a first card with a button right above it.
A holiday's own card (its levels): `<Card class="ui-holiday-card">` with `data-holiday` on it or around it; its colours stand at the end of
`tokens.css`. A new holiday needs a picture in `EDGE` and its three colours; `HolidayEdge.test.tsx` fails without them.

### `PlayFrame`

The frame of every play area: way back, level, numbers, More and the tools round the board. A game hands over words, `Value`s, `Tool`s and its
board and never asks for the layout; only `play-frame.css` moves things, so a phone can be turned in the middle of a level. The tool used most
is gold and stands last; at most four. `Value` needs `usual`, the longest common value ("59:59"), because nothing may move. A long name gets
smaller, then takes two lines, then ends in "…"; `full` stands in More. A tool with `ring` has given something that is still on the board (a tip): it stands as before with a ring round it, without its count. With none left and more to come, `waits` makes the count the time until the next (Hive's tip), and a tap says how they come.
Restart beside the board (Crates, Bubbles) is a `RestartTool` in `again`: it stands beside More, away from the edge, with arrow buttons on a phone above it, and in landscape below it. It asks "Sure?"
as the one in the drawer does; a desktop has Restart in its `bar` instead. `place="float"` makes a tool small and lets it float over the board, above the arrow buttons on a phone and beside the lowest buttons where a landscape window is too low for all (Crates' Pull), so that it costs the board nothing. `PlayFrame` measures that; still too low, all tools get lower.
A tool whose name changes gets the `other` name too, so its button keeps its width in a desktop's bar.
`kind="red"` is a tool that says something is wrong or asks "Sure?" (`--ui-alarm-…`). A tool with `onHold` works while it is held and is larger. Numbers that
run (Rush's time) go into `meter` in a `ui-values` box, two with long names with `ui-values-two`. `under`: the board lies under everything, up to
the window's edges, and can be moved (Hive's); `onRoom` then says how much the buttons take at each edge, so the board can fit itself between them,
and `plate` puts a plate behind the level's name while the board lies there. A `Value` with `onClick` is a button (Hive's clock pauses; Marbles' belt says what it counts: a long name would leave the level's no room on a phone, so it has an icon); `paused`
lights the numbers while the clock stands, over the drawer too. Messages are a `Bubble` at their button; one about the board stands where it
covers nothing it speaks of (`hive/game/note-place.ts`). An example: `/dev/ui?play=1` (`&pad`, `&under`, `&tools=3`, `&left`, `&name=…`).

### `PlayLoad`

Every page of a level that is fetched: `load` gives the level, null when it led elsewhere itself, throws when it did not load (`asked` does so
for a list the server could not be asked for) and `Gone` when a shared one was taken back. After 300 ms the frame stands there with Pim
waiting; what fails says so in plain words with one button, never with a technical message. `/dev/ui?play=1&load=wait`, `failed` or `gone`.

### `PlayMenu`

More: the level's own things first, the app's below the line. A drawer for fingers, a menu on a desktop, whose bar has Restart already.
Restart stays in the drawer also where the game has one beside the board.
`PlayFrame` opens it. A game adds lines to `goals`, never a new kind of content. `state` gives feedback the level and what was played of it.

### `ToolBubble`

A `Bubble` at its tool in a play area: `anchor` is the tool, and it finds its place in every layout. A tap on the tool closes and opens it again
(`pressed`), a move in the game closes it.

### `ArrowPad`

Arrow buttons for `PlayFrame`'s `pad`, on when the player wants them (`dpadShown()`). A press steps, holding walks on.

### `Others`

"How others did": `useOthers(url, words, sync)`, the line and the list. In More and in the win dialog, which first waits for the game's `sync` to bring the win
to the server (four seconds at most). Players without a username are nowhere in it.

### `WinDialog`

A level won, in every game: title, stars, the badges earned, at most three numbers (the first counts up), one sentence that says what comes next,
how others did, and the way on. The badges' place is always kept; a tap on them says what they mean (`badgeRules`: name and rule; the second is left out in a level without that badge). `tip`: silver, without rays and badges. A run without stars gives `big`.
A game chooses its words and its `confetti`, nothing else; `line` takes a `WinLine` in place of how others did (Rush: its place on the leaderboard). See `/dev/ui?play=1&won=3`.

### `StarMeter`

The points so far against the marks for the stars, in the frame's `meter` (Bubbles, Jewels) and over a help scene. `marks`: one per star that points give, the most last.

### `LostCard`

A level lost (`--board` around it: the board's width): over what has nothing left to do, or beside the board, so what is left on it can be seen. Undo and Try again (on top
with a keyboard, where Enter does it), never a dialog in the middle.

### `OverLevel`

Settings, Achievements and Leaderboard over a level, on the game's tab: the same components as the pages, given `over`. Nothing there leaves the level.
A game whose play is not saved (Rush) hands over `unsaved`: what loads the app again (the language, signing in) then asks first.
Not for pages without something to lose.

### `Hub`

A game's overview (`HubPage`), the same page for every game: Levels, Challenges, Endless, Workshop. A game describes itself once as a `HubGame`
(`shared/hub/game.ts`, filled in under `web/src/<game>/ui/`); the page never asks which game it is. A tab holds one or more views (`HubView`): each
has a name in the address (`#rush`) and gives an `aside` (what matters now: beside the list on wide screens, above it elsewhere) and a `main`.
A new kind of challenge or endless board is a new view, not a new tab.

### `Levels`

The Levels tab: next up, today's challenge, a holiday that runs, the totals (from the tablet on), all levels. `TodayCard` is the card for today.

### `LevelCard`

The one level that matters most on a page, with its picture and a gold Play; the whole card is the link. One per page.

### `LevelTile`

A level in a list: green when solved, gold with Pim on it when it is next, dark with a lock while shut, a dashed line when it was begun, a purple corner
when it teaches something. Its tap area is the tile. A difficulty beyond Master (`mark`) has all five dots in its
own colour and a sign beside them. `text` puts a date in place of the number.

### `LevelList`

Tiles under a filter that stays in sight, with the count at its right. The filter (`LevelFilter`) is one button that names what is shown; its menu says in words
what every choice shows and how many levels that is. Choosing one moves nothing: the cards above and the button stay where they are. Only the tiles in sight exist, so a list may hold thousands. Give it `next` and
it shows a button that scrolls there while that level is out of sight.

### `BoardCard`

The first of a leaderboard on a game's page, and the player's own place below them when it is further down; its head leads to all players. The
view asks once (`useBoard('bubbles-rush')`), so the card can change its place with the layout. `places`: 3 on a phone, 5 on an upright tablet, 7
beside a column. Until it has loaded the card stands there with quiet rows, so nothing jumps. `quiet` on phones: without a connection it shows nothing there, a card says so on larger screens. The three medals are `--ui-medal-1` to `-3`.

### `ModeView`

A mode without levels (Zen, Rush, …) as a view of a tab (`modeAsView`): a large card with the player's best over the game's cover and the way in, the
first of its leaderboard, and three short rules. `tone`: `rush` is red and in a hurry, `zen` blue and calm. Its results and the board in play are kept by
`shared/mode-scores.ts`.

### `Endless`

The Endless tab's levels (`endlessView`): the difficulty bar, New level and Options in one card, below or beside it the levels made so far,
newest first. A game gives its store, its difficulties (one after Master is marked with a flame) and what its Options hold. What differs
from the start shows: a gold edge and a dot on Options, and a line that says what is set, with Reset.

### `OptionsDialog`

How new levels are made: cells, size and the special things they may have (`FeatureChoice`). Nothing counts until Save. In two columns where there is room, unless the things are all there is.

### `FeatureChoice`

The special things a new level may have: `FeatureWay` ("Surprise me" or "Only my pick", each with a choice of its own) and `FeatureTiles` (how many are
on, All and None, a tile with a picture for each, `ThingTile`). For a dialog with the class `ui-features`, which may set them beside the rest
(`ui-features-two`). `OptionsDialog` and `GenerateDialog` are made of it.

### `MakeLevel`

While a level is being made: Pim, a bar that runs, Cancel. No level found: it says so and offers another try and the
Options (`onOptions`; from a level `askForOptions()` and the way to the Endless tab, which opens them). Leaving it stops the work. For
every place that makes a level, never an `alert`.

### `SeasonCard`

What has its season, on Levels: a holiday's levels, the year in review. A picture, a title, one line. `href` leads there, `onClick` opens
something; `holiday` gives it that holiday's colours. The same card with `chosen` is one of a list (the holidays under Challenges), `done` puts a
tick on it. `Levels` places it: right below the next level on phones and on an upright tablet, there in place of the totals.

### `HolidayBoard`

A holiday's levels as doors, eggs, rockets, masks, pumpkins, hearts or joke boxes. A solved piece shows it by its picture (painted, lit, open) and its
stars, the next one glows. While the holiday is on Pim visits: on a phone on its corner, on a desktop beside it where the margin has room. Four in a row, eight (doors: six) from 560 px of its own width. Always on the holiday's dark ground, in light too: text on it is
`--ui-holiday-ink` or `--ui-holiday-soft`, what shines `--ui-holiday-glow`. A new holiday needs its `Piece`, a place in `placeOf`, its words in
`holidays-strings.ts` and its board's colours in `tokens.css`.

### `Holidays`

Challenges, Holidays (`holidaysView`), and its card on Levels (`HolidayCard`). A game gives a `HubHolidays`: its sets, how the list from the server is, where a
level is played, a sentence for each holiday. The one that is on comes first; coming back from a level the same one is shown.

### `Workshop`

The Workshop tab: `workshopViews({...})` makes its two views, My levels (`#workshop`) and Other players (`#others`), from what a game tells of its levels
(`web/src/<game>/ui/workshop.tsx`). A tab opens on its first view; one with nothing to show may ask to be skipped (`skip` in `HubView`), as My levels does
without a level. Drafts and shared levels stand apart, and a group without levels is left out. What a card has besides Play is in its menu. The filter works at
once: open beside the list where there is room, else at its button, which has a gold edge and a dot while it does something.

### `ShelfCard`

A level somebody built: its picture, name, one line, difficulty and stars. With `menu` it has Play and three dots; without one the whole card leads to
the level. Without a difficulty a `sign` says why (not checked, no solution). `news` takes the line's place for a moment ("Link copied").

### `Daily`

The daily challenges of a game's overview (`shared/hub/`): `dailyView(name, daily)` gives the whole view, today's level, who plays it, the week. A game
brings its rules (`DailyGame`: weeks, streak, theme, how a result reads) and the component that draws its week. What "today" is comes from
`today()`, which follows midnight and a wrong device clock (`shared/clock.ts`): never ask the device's own date for it.
Coming back with a day just solved, the week is brought into view (`hub.settled`: once the page is back where it was left), without moving the focus.

### `Day`

One day of a week: `DayBox` is the link and says what the day is, `DayFace` carries its name, stars, difficulty or lock, badges and Pim. The game draws the
ground (a crate, a bubble, a cell) and reads the state from `data-state`, `data-today` and `data-fresh`: solved just now, shown happening once,
over by 1.5 seconds. Solved with a tip: a white bulb on a round that is dark in both themes. A week shrinks with a narrow phone and grows with `zoom` on larger screens.

### `WeekPicker`

The week shown, with the ones before and after at its sides and all of them in a menu. A trophy: every day solved; a crown: each on its day.

### `Players`

Who plays today's challenge, in the order the server gives. The player's own row stands at the bottom, in its own colours (`--ui-me-*`), until today's is solved. Without a
connection the others are missing, never old names in their place. The columns are as wide as what is in them and the name gets the rest; a card narrower than 300 px
leaves out stars and badges, the list of all puts them in a second line instead.

### `EditFrame`

The frame of every level editor: back, name and result, the tools near the thumb, More and Play round the board, the same control in the same place in every game.
A game gives its `ToolGroup`s, its board and what it can do; only `edit-frame.css` moves things. What can not be used now is greyed, never see-through: the board may lie behind it. `useEditor` (`edit/editor.ts`) does the rest for all three: undo and redo of
any level value (`history.ts`: one stroke is one step, a name is none), Save, Play, a copy, sharing, the question before changes are lost, and the keys Z, Y and S. `strokes.ts` tells drawing
from zooming, moving and erasing, so that two fingers never draw,
and hands on a fast drag in steps of a few pixels, so that no cell on its way is left out. Erase is a tool with its own button (`eraser`). `under` and `onRoom` are as in `PlayFrame`. A tap on the board that
closes a bubble draws nothing. Escape closes what is open and then leads back like the arrow. An example to draw on: `/dev/ui?edit=1` (`&named`, `&state=bad`, `&state=shared`, `&open=solution`, `&left`, …).

### `EditRoute`

The page around an editor: another level is another editor, the first save of a new one is not, and a level that is not there is said, never an empty editor.

### `ToolSheet`

An editor's tools in their groups: a panel on larger screens, a row of those used last and a sheet with all on a phone. The picked one is gold and stands first in the row, its name shown for a moment.
Pictures that say little get their names below (`named`); a name that only says enough in its group has a `full` one for the row. A group with a choice of its own (`own`: Bubbles' colours) takes the row, and on an upright tablet stands beside all the others; `columns` lets short groups stand side by side.
Many tools with names (`named="fill"`, Crates) stand as many beside each other as fit, and the list scrolls. Without names, `about` shows a card for the tile under the mouse, at its height beside the whole panel (it covers no other tile): its name and a line on what it does.

### `EditDrawer`

What a phone's editor opens: a `Drawer` with a title and a cross.

### `EditMenu`

More in an editor: share, generate, solution, the game's own, clear, how it works, and the app's below the line. Clear does not ask, as Undo brings everything back.

### `SolutionPlayer`

The best solution in place of the drawing tools: a slider to any move, Start, Back, Next and Play, which is gold everywhere. The game shows the move it is told (`at`) and nothing else.
It takes the focus to its Play and gives it back to the button that opened it.

### `Problems`

The line below an editor's name: difficulty and result, or in red how much is missing, which opens as a bubble without moving anything. Every problem is a sentence that says what to do;
the bubble is reddish and Pim looks shocked beside it.

### `ShareDialog`

Sharing for good: picture, the level's name, the player's name. Signed out it offers to sign in (the level is saved first), and what fails is said in it with all that was typed still there,
scrolled into view. The title stands above the picture; on a phone on its side the picture stands beside both. More than two ways to sign in stand two by two, Cancel below them. `ShareOwn` is the same from the Workshop.

### `LeaveDialog`

Before changes are lost: Save and leave, Leave without saving, Keep building. `useEditor` asks for every way out: back, Escape, the browser's back, and what loads the app again from the settings over the editor (another language, signing in). Closing the tab is the browser's own question.

### `GenerateDialog`

The options of a new level (`FeatureChoice` for the special things), then `MakeLevel`. The game gives its difficulties, sizes and features (`GenerateOf`) and the work (`make`), and puts the result on the board as one step.

### `HowTo`

How an editor works, a scene and a sentence or two per card. By itself the first time, then from More.

### `Hint`

A line over the board about the tool in use. Closed once, it never comes back; it also goes once the player did what it says (`done`). The board keeps clear of it (`ref`).

## Adding something

**A page**: `PageFrame` with a title, its way back and at most four tabs; cards in it; loading shapes, a `StateCard` for a failure and
for an empty list; the route in `App.tsx`; a way to it that players find.

**A game**: its colours, words, pictures and badges, its board, and only the views no other game has. Everything else comes
from `web/src/shared/`. See [game-frame.md](game-frame.md).

**A holiday**: the five points of the recipe, in every game.

**A part**: its file and CSS (classes start with `ui-`), its test, a heading here, a section on `/dev/ui`.

## Before you are done

- [ ] The five layouts, and 360 × 640
- [ ] No shadow or outline cut off: `cutOff()` (`web/src/shared/dev/cut-off.ts`) finds nothing on the page and in each of its dialogs and menus, on a phone and on a desktop.
- [ ] Dark and light
- [ ] German, and the longest values (`1:23:45`, 10,000 moves, a name of 60 letters)
- [ ] Reduced motion
- [ ] Keyboard alone: reach everything, see where you are, Escape closes what is on top
- [ ] No connection, an empty list, a slow answer
- [ ] A holiday (`?holiday=christmas` or the testing options)
- [ ] Heard, and quiet where it makes its own sound
