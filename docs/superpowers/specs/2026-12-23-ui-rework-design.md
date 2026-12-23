# The new look: design

**Approved screens: [Games UI rework](https://claude.ai/artifact/GeiV5mbTFCLXJK8BX8Cg1Z)** (how to read them: "The designs" below)  
**Status:** approved by the owner on 2026-12-23

Decided with the owner in December 2026. What every screen does is in the second part,
[2026-12-23-ui-rework-screens.md](2026-12-23-ui-rework-screens.md); this part says why, how it is built and in which order.

## Why

The play areas are the reason: too much around the board, too little room for it, above all on a phone. The rest of the app
follows, so that it all looks and works alike. It should not look like an ordinary app: lively, a bit playful, with
animations, and dressed up on the holidays.

**Goals**

- On a phone the board gets as much room as possible, upright and on its side.
- Everything works by touch and by mouse, on phone, tablet and desktop, without learning it twice.
- One look: raised 3D buttons, soft gradients, few things on the screen, Pim where he adds something.
- Built once: what several games or pages show is one component.
- A style guide in the repo, so later work (by people or agents) keeps the look.

**Not part of it**

- Rules, levels, solvers, points, sounds and music stay, and so do the words and scenes of the help. The generators stay too, with one
  exception: Endless and Generate learn to leave things out (see "Endless and its Options"). Daily, holiday and campaign levels
  come out exactly as before.
- How the boards are drawn stays; only their size, their place and moving or zooming them change. New: zoom in the Crates editor.
- Admin statistics, the bench and try pages and Crates' `StatsOverlay` keep today's look. They must still work.

**It has failed if**

- the board on a phone is smaller than today, or something on the screen moves when a text changes;
- something a player can do today is gone (except what "Goes away" lists);
- a game has its own copy of something that is shared.

## The designs

The pictures are on a private canvas of the owner, "Games UI rework": https://claude.ai/artifact/GeiV5mbTFCLXJK8BX8Cg1Z.
An agent in a session of the owner reads it with the claude-artifacts tools: `project/canvas.json` lists pages and boards,
`project/<board>.dc.html` is one screen as HTML with every size and colour. The screens document names the boards without
their `R3-` prefix (`Hub-Daily` is `project/R3-Hub-Daily.dc.html`). The page "Not chosen" holds turned-down designs: do not
build from it.

When they disagree: this document, then the screens document, then the picture. The pictures show sample data; their
absolute positions are for those five sizes and are not to be copied as such.

## Approaches

| | What it is | Good | Less good |
|---|---|---|---|
| **Step by step (chosen)** | Shared parts first, then the views move over in steps on main | Each step can be played and corrected early, the play areas first | In between, main has new and old pages side by side |
| All at once | The same on a long branch | Main never looks mixed | Problems show late; every fix on main has to be carried over |
| New styles on the old pages | Restyle, keep the structure | Quickest start | The new layouts do not fit it, and every game keeps its own copy |

The owner plans no release until all of it is done, so players never see the mix. Nobody runs the Release workflow
before that without asking the owner.

## Sharing

The owner's rule: **share as much as possible, between the games and between the views.**

- A new view starts from the shared parts. Something that a second game or page needs moves to `shared/` then, not later.
- A shared component never asks which game it is in. The game hands over what differs: words, colours, a picture, a
  component for a slot. `if (game === 'hive')` in `shared/` is a mistake.
- Settings, Achievements and Leaderboard use the same page frame as the games' overviews, and the three editors one
  editor frame.
- What stays in a game: its name and colours, the picture of a level, its words and units (moves, points, time), the names
  of its badges, the look of a day in the week, its features or clues for Options, its tools in the editor, how it is played,
  and views no other game has (Rush, Zen, Legacy). They too are made of the shared parts.

Each game describes itself once, in a typed object (`web/src/<game>/ui.ts`), and the shared views take it. Its shape is the
builder's, but a new game should need that object, its board and its own views, and no copy of a page.

Folders in `web/src/shared/`:

| Folder | Holds |
|---|---|
| `ui/` | The parts: button (raised, gold, round, quiet), card, switch, tabs, bar with two handles, slider, on/off, text field, menu, drawer, dialog, question, message bubble, badge and stars, difficulty bars, progress, Pim, the card for errors and empty lists, the line "No connection", loading shapes |
| `page/` | The frame of a page: title, tabs (bottom, side or bar), More, the holiday decoration around it |
| `hub/` | Next up, today's card, level tiles and list, filters, today's players, the week, the holiday list and board, difficulty and Options, Endless, Workshop |
| `play/` | The frame around a level: top bar, tools, More drawer or menu, messages, how others did, win dialog, loading and failing |
| `editor/` | The editors' frame: name, tools, all tools, problems, solution or test, Share, Generate, leaving |

What is shared already (`HelpBook`, `HolidayBoard`, `LevelFilters`, `DifficultyRange`, `VirtualGrid`, `HeadActions` and
others) is used further, moved or replaced there. `docs/game-frame.md` is kept true in every step.

## Layouts

| Layout | When | Notes |
|---|---|---|
| Phone upright | narrower than 600 px | tabs at the bottom |
| Phone on its side | wider than high, lower than 500 px | tabs at the left edge |
| Tablet upright | 600 to 999 px wide | one column, tabs at the bottom |
| Tablet on its side | 1000 to 1279 px wide | two columns, tabs in the bar |
| Desktop | from 1280 px | two columns, tabs in the bar |

- **Pages** go by the size of the window alone, so a small window on a desktop gets the phone's layout.
- **Play areas and editors** also go by the main pointer: with touch (`pointer: coarse`) the phone's and tablet's layout with the
  drawer, with a mouse the desktop's with keys, hover and the More menu. A window too small for the desktop's takes the phone's.
- One place in the code decides this (a signal and matching CSS). Components do not have breakpoints of their own.
- The smallest phone is 360 × 640 px. Notches and rounded corners (`safe-area-inset`) are kept free, and turning the device
  in a level loses nothing.

## Rules for every screen

These become part of the style guide.

1. **Nothing moves because of a text.** Values that change have a box of fixed size and digits of equal width; a value that is
   too long gets smaller. Check with the longest values and in German.
2. **Back is always visible**, top left, on every page and in every level, for left-handed players too.
3. **Opening something never loses the level.** Settings, Achievements and Leaderboard lie over the level as a dialog. Crates
   and Bubbles save the level in play on the device, as Hive does.
4. **Messages lie over the board**, at the button they belong to. Each can be closed, and its button opens it again free of charge.
5. **Controls are not stretched.** On a large screen they keep a sensible width instead of filling it.
6. **Players without a username do not exist for others**: in no list, no place, no count.
7. **Light is only other values** of the same colour variables. A component has no rules of its own for light, except where the
   screens document says so.
8. **Holidays follow one recipe**: one thing on the edge of the first card, one behind the page, a card in the holiday's
   colour, Pim's outfit, and in a level only the board. Nothing covers a button or a number.
9. **Reduced motion**: nothing moves by itself; things appear or fade in.
10. **Readable and reachable**: text at least 4.5 : 1, buttons at least 44 px, everything by keyboard with a visible focus, names for
    screen readers, never colour alone.
11. **No browser message boxes** (`alert`, `confirm`): the shared question instead.
12. **Every new thing is heard**, as `AGENTS.md` and `docs/audio.md` say.
13. **English and German** for every new text.

## The style guide

`docs/ui-style.md`, written first, before any component. Whoever changes the UI reads it; `AGENTS.md` says so in one line.

- What the look is after, in a few sentences, and what it is not (a gallery of dos and don'ts).
- Colours for dark and light by their purpose, type sizes, spacing, corners, shadows and the raised edge, icons, animations with
  their lengths. The values live once, as CSS variables in `web/src/styles/tokens.css`; the guide explains when to use which.
- The rules above, the layouts, and the holiday recipe.
- Each shared component: what it is for, when not to use it, where its file is.
- How to word things: short, plain, what the player can do now.
- How to add a page, a game or a holiday, as short steps.
- What to check before a change is done.

It grows with the build: a component is in the guide in the same commit that adds it. Beside it there is a page for
development only (`/dev/ui`, like Hive's try page), which shows every shared component in all its states, in dark and light.

## The steps

Each step gets its own plan and ends with something the owner can play. It covers all five layouts, dark and light, the
holidays, loading and errors, and both languages. A step removes the code and the styles it replaces.

1. **Style guide and shared parts.** `docs/ui-style.md`, the variables, `shared/ui/`, `shared/page/`, the development page. Nothing
   changes for players yet.
2. **Play areas** of Crates, Bubbles (with Zen and Rush) and Hive: frame, drawer and More, messages, tips, stuck, won and lost,
   how others did, saving the level in play. From here Settings, Achievements and Leaderboard open over a level, still with
   today's content.
3. **Home and the overviews** of the three games, with Endless and its Options, Workshop, Challenges and the holidays. The egg
   hunt goes, Zen moves.
4. **Settings, Achievements, Leaderboard and the remaining dialogs**: help, What's new, sound on the first start, beta, much is
   new, pop-ups, questions.
5. **The editors** of the three games.
6. **Finish**: old styles and unused parts out, README, `docs/game-frame.md` and `docs/ui-style.md` checked against the code, the
   announcement in What's new, `pnpm check`, a full round on real devices by the owner.

Old and new pages live side by side until step 5, although all styles are global today. So a new component brings its
own style file with class names of its own, and does not touch the old files; those go when their last user does.

Every step's changes for players get their changesets as usual.

## What the server needs

| For | Needed |
|---|---|
| How others did, on every campaign, daily and holiday level | The results of a level by its id, as the daily results are today, plus the asking player's place. Today it exists for daily levels only. |
| Today's players | With each player their days in a row, and those who have a streak but have not solved today's yet; the number of all |
| Top collectors | Players by number of achievements over all games, more medals first on a tie: the first three, the asking player with their neighbours, and the whole list |
| Your place on a leaderboard | The next player ahead and the points to them, also when you are further down than the list goes |

Only players with a username are in any of these. Days in a row count as the app counts them for the player today
(`streak`). No save format on the server changes; the level in play is not synced.

## What is new on the device

- The level in play in Crates and Bubbles: one per game and level, gone when it is won or restarted, dropped without a word when
  it does not fit the level any more. Undo comes back too.
- The Options of Endless, one set per game (see "Endless and its Options").
- Marks for "seen once": Zen has moved, the sign-in question closed, a hint closed in an editor.

Nothing a player has today is lost: progress, levels of their own, settings.

## Endless and its Options

Options has two ways, and both need more than the generators offer today, where chosen features must all appear and a
random mix cannot leave one out.

- **Surprise me** (the start): a random mix, drawn as today, from what is switched on.
- **Only my pick**: nothing but the chosen things may appear. Not all of them have to; each level has at least one, where its
  difficulty allows. Nothing chosen gives plain levels.
- **Extreme in Hive** needs every kind of clue, as today. An Extreme level uses them all whatever is chosen, and Options says so
  while the difficulty reaches up to Extreme.
- **Taking over Play custom**: New level must not change by itself for anyone. So Surprise me is on with everything switched on, the
  difficulty range stays as the player set it, and the old choice of features waits under Only my pick. The old single
  difficulty and size are not taken over.
- **After a win**, New level follows the Options of that moment, also after a level made with Play custom.
- The filter above the player's own Endless levels (not 3 stars, not Flawless, ...) stays.

This is work in `core/` of all three games: in step 3 for Endless, used again by Generate in step 5. The rules in `AGENTS.md` for
changing `core/` apply, with the generators' documents and measurements.

## Settled where the screens leave room

- **Sharing a level** keeps the optional field for the player's name, as today. A shared level is listed by that name, whether or not its
  player has a username; levels shared before stay as they are. Rule 6 is about players' results and places.
- **How many players have an achievement** is counted as today, over all accounts, and so are the achievements for players who solved
  your shared level. Only Top collectors is limited to players with a username.
- **A run of Rush** is not saved. Changing the language or signing in from Settings over a run asks first, because it ends the run.
- **After signing in** the player is back where they started: in the level, the editor or on the page, with a short message there on how it went.
- **Zen and Rush** get their help in the shared viewer, with today's words.
- The release notes and GitHub links on the home page and the credits for sounds and music in Settings stay.

## Pictures to make

- The three cover pictures of the home page in light. They exist only in dark.
- Pim looking up (loading and "nothing here") is drawn by the app's own Pim; no new file.

Everything else is drawn by the app or in the repo already.

## Goes away

- **Crates' egg hunt**: finding 240 eggs is too tedious. The card, the hidden eggs, the message, `state/eggs.ts`, its strings and its
  part of the README. The Easter levels and the Easter decoration stay.
- Play custom (Options replaces it), the pause screen of Hive (the drawer replaces it), the line with the keys under the board
  (they are in the help), the Results button of the daily levels (the line "how others did" replaces it), width and height in the
  Crates editor (the room grows as you draw), Bubbles' own tab for Zen (it is under Endless; old links lead there).
- The first question about signing in as a dialog: it is a card on the home page.

## Known faults this settles

- On the first start both volumes are set to 0, so turning the sound on stays silent (`beginSoundSetup` in
  `web/src/shared/audio.ts`). They start muted at 50 % and 25 % instead.
- A level that does not load shows a technical message and no way to try again; a shared level that is gone sends the player to
  the Workshop without a word.

## How it is checked

- Tests of the shared components for what they do (keys, focus, closing, sizes kept), and the tests of today's views moved
  over: a behaviour that stays keeps its test.
- In the browser: each view in the five layouts, dark and light, English and German, with the longest values, with reduced
  motion, and offline.
- Server changes with Go tests.
- After each step a list of today's actions on the views it replaced, each found again in the new ones.

## Left to the builder

The shape of each component and of a game's object, file and class names, how the layouts are done in CSS, animation
details within the rules, the wording of the server's answers, and the exact breakpoints if the ones above turn out badly on
a real device.

## Asks the owner

The words of the announcement in What's new, and anything that would take something from players that is not in "Goes away".
