# Room for many games: design

**Screens: [Games: views for many games](https://claude.ai/artifact/31f7vBZrrx6Rs9tXvgLdkp)**, page "Chosen so far" (how to read them: "The designs" below)  
**Status:** approved by the owner on 2026-12-25

## Why

There are five games now, and the pages that show all of them are crowded, above all the home page. They were made for
two or three games:

- Home shows every game twice, as a button in the strip of today's challenges and as a large card.
- Leaderboard and Achievements have a tab per game, and a row of tabs has room for four. Jewels alone has seven boards
  in one switch, which overlap on a phone.
- The table of levels in the statistics has a column per game.

**Goals**

- Home, Leaderboard, Achievements and Statistics work with five games and with tens of them, without another redesign.
- Home says less at once: what to continue, what today brings, then the games.
- Every game is recognized at a glance by its picture, however small.
- Players put the games they like first and hide those they do not play.
- Choosing a game works the same in every view: one shared picker.

**Not part of it**

- Rules, levels, points, the achievements themselves, the pages of a game (its hub) and the play areas.
- An order of the player's own for all games (see Approaches).
- The admin statistics, whose colour per game does not scale either. They must still work.
- How the server works out the boards, and how much a game loads to say how far the player is. Both grow with the number
  of games; measure them when there are about ten.

**It has failed if**

- something a player can do today is gone, except what "Goes away" lists;
- a view needs its own code or layout for a certain game or number of games, other than the limits given here;
- something moves under the player's finger while the page loads or while they edit their games.

## The designs

The canvas is private to the owner; an agent in a session of the owner reads it with the claude-artifacts tools:
`project/canvas.json` lists pages and boards, `project/<board>.dc.html` is one screen.

| View | Boards |
|---|---|
| Home | `Fav-Desktop`, `Fav-Phone`, `Pick-Tablet`, `Pick-Desktop` and `Pick-Phone-5` (five games, no favorites yet); editing: `Fav-Desktop-Edit`, `Fav-Phone-Edit` |
| Leaderboard | `Lead-Desktop`, `Lead-Phone`, `Lead-Phone-Open` |
| Achievements | `Medals-Desktop`, `Medals-Desktop-Game`, `Medals-Phone`, `Medals-Phone-Game` |
| Statistics | `Time-Desktop`, `Time-Desktop-Game`, `Time-Phone`, `Time-Phone-Game` |

The game pictures on all boards are today's covers, some cut to a square. They stand in for the new ones (see Pictures).
All other boards are ideas that were not chosen: do not build from them. "Game 6" and on, and all numbers, are samples.
When they disagree: this document, then `docs/ui-style.md`, then the picture.

## Approaches

The owner chose from drawn screens on 2026-12-25.

| Question | Chosen | Turned down |
|---|---|---|
| Home on tablet and desktop | **Small tiles** with picture, progress, today's status and streak: closest to today's look, keeps the pictures | App icons only (no progress to see); a list beside one large game (one game at a time) |
| Home on phones | **App icons** with a sign for today's challenge: the most games on a small screen | Small tiles in two or three columns (long page); a list that unfolds |
| Arranging the games | **Favorites and hiding**: one tap per game, and a new game has an obvious place | An own order by dragging: tedious with many games, and it is unclear where a new game goes |
| Choosing a game elsewhere | **A picker**: one button opens a panel with all games | A list always beside the content: takes room, and on a phone it is one page more |
| Statistics | **All games together, then one game** through the same picker | A table with a row per game |

## My games: favorites and hiding

A player's choice is two lists of game ids: favorites, in the order they were starred, and hidden games.

- Unstarring and starring again puts a game at the end of the favorites.
- **Hiding a favorite** keeps its star: shown again, it is a favorite again, at its old place.
- **A hidden game** is not on the home page: not among the games, not in Carry on, not in today's challenges or their
  count ("5 of 24" becomes "5 of 22"). It keeps its progress, stays in Leaderboard, Achievements and Statistics, and
  its own pages, links and points are untouched. Its part of the home page (`home.ts`) is not loaded.
- **The order** everywhere in the app: favorites, then the rest in the order of `web/public/games.json`; in the picker and
  on the achievements' shelf hidden games come after the rest.
- A new game is neither: it appears among the rest.
- An id the app does not know (a newer version on another device) is kept and ignored.

**Where it is kept.** On the device, in one store under `web/src/shared/` (opened with `openShelf`, so several tabs do not
overwrite each other), and with sign-in in the account, so it is the same on every device.

**Syncing.** Both lists go together with the time of the last edit, and the later edit wins as a whole. Merging the lists,
as progress is merged, would bring back what a player had removed. A device where nothing was ever edited sends no lists and takes
the account's. The device also remembers which account its lists belong to:

- Edited signed out, before any sign-in: they belong to nobody yet, and take part in the first sync like any other edit.
- Signing out keeps them on the device, still marked with that account.
- When **another account** signs in, its lists replace the device's, whatever the times say (empty when it has none). One player's
  choice never reaches another's account.

The server keeps one row per account (a new table and migration), behind `GET` and `POST
/api/account/games`; `POST` answers with what counts now. It checks that both are lists of short texts with a sensible
length, takes a time in the future as now, and does not check the ids against its games. Deleting the account deletes the row.
It syncs at the moments `watchSync` does. Offline, everything works and goes out later.

## Home

From top to bottom: the title and the buttons, a message if there is one (`Messages`, as today), Carry on and Today's
challenges, the games, the links to the release notes and the code (as today).

### By layout

| Layout | On top | Games |
|---|---|---|
| `desktop` | Carry on and Today side by side, Pim in Today | Tiles, 6 in a row (5 with up to five games shown) |
| `tablet-side` | As `desktop` | Tiles, 5 in a row |
| `tablet` | Side by side, without Pim | Tiles, 4 in a row (3 with up to five games shown) |
| `phone` | Today, then Carry on | Icons, 4 in a row |
| `phone-side` | Today and Carry on side by side | Icons, as many as fit |

### Carry on

- **Large screens: one card**, the game played last: its picture, name and the gold button with the next level.
- **Phones: a row that scrolls sideways** with up to three games played last: the game's icon, name, next level, a play sign.
  Only the first sign is gold. The whole card continues the level.
- No progress in either (the owner's wish); the tile has it.
- **Played last** is new: the device keeps the time each game was last played, set when a level or a run of a mode is
  opened to play. Looking at a game's page, or building in its editor, does not count. It is not synced. What is missing is filled up with games that have progress, in the
  order above. A player without any progress gets the first game, with "Play" instead of a level.
- The button leads where today's gold button leads: the next level, or the game's page when there is none.

### Today's challenges

- The count, and a row of marks, one per game shown, the solved ones first. From 31 games on the row is one `Progress` bar.
- Below it what to play next: the first unsolved challenge as a button on large screens, up to three on phones, in the
  order above.
- When all are solved, a line says so in place of the buttons and Pim hops, as today. When none is there yet
  (offline, or the server is still making them), the line says that.
- A holiday's greeting comes first and the title below it, as today; the holiday's edge stays on this card. The card has room for both
  from the start.

### The games

- **A tile** (tablet, desktop): picture with the Beta ribbon, icon and name, a thin progress bar, and below them today's
  challenge: tick and "Solved", or "!" and its difficulty, with the days in a row at the right when there are any. The
  upper part opens the game's page, the lower line today's challenge.
- **An icon** (phones): the game's own icon picture on a rounded square, the sign for today at its corner, the name below. It opens
  the game's page. A long name gets smaller or takes a second line; it is never cut.
- **Groups**: "Favorites" and "More games". Without favorites there is one group, "All games".
- **Filter**: "All" and "Open today" (games whose challenge waits). **Search** by name, from nine games shown on. Neither is
  kept for the next visit. If nothing fits, a line says so.
- **Loading and failing** as today: a tile stands at once at its full size and fills in; a game whose part fails keeps its tile without
  progress and status.

### What may change while it is open

Each game answers on its own, and the account's lists may come later still. So that nothing moves:

- Today and Carry on have their full size from the start and show shapes until every shown game has answered or failed, for two seconds at
  most. What is missing then counts as "not there yet".
- After that, the games offered there, the order of the marks and the groups stay as they are until the page is opened again.
  Within them a status, a count or a progress bar may still change.
- Favorites and hidden games that come from the account are saved at once and shown at the next visit. The one exception is a
  device that has no lists of its own yet: if they arrive while the shapes still show, they are used at once.
- "Open today" is worked out when it is tapped; a game that answers later joins at the end.

### Editing

An Edit button beside the filter (an icon on phones) opens the edit view in place of the page's content; on a phone it
fills the screen.

- Every game has a star and an eye, both 44 px: on the tile, on phones in a list with one row per game. Hidden games are in a group
  "Hidden" at the end, dimmed.
- Every tap counts at once and is saved; Done only closes the view.
- **While editing, every game stays where it is**: the star fills or the tile dims, and the games move into
  their groups when the view is closed. (In the picture they move at once.)
- The view has an address of its own (`/#edit`), so the device's back button closes it.
- When games are hidden, a button at the end of the home page says how many and opens the edit view. When all are hidden, a `StateCard`
  says so and leads there.

## Pictures

Today's covers show a whole board with many small things. That was made for a large card; on a tile or an icon the games are hard to
tell apart. Every game gets **two new pictures, each drawn for its size**. The icon is never a cut or shrunk cover.

| | Icon | Cover |
|---|---|---|
| Used | Home on phones: the games, Carry on, the edit list | Home on tablet and desktop: tiles, Carry on. Also where covers are used now (What's new, the cards of the modes) |
| Shape | Square, corners rounded by the app | 16:9 |
| Shows | One object that stands for the game, large, on a plain ground in the picture's own colour | One moment of the game: two to four large things, with free ground around them |
| Must be recognized at | 42 px (the edit list) and 70 px | 170 px wide |
| Looks | One picture for both themes | A dark and a light one, as today |

Both have no text or numbers that have to be read, and no fine detail. Both use the shapes and colours the game itself has. The icons
look like one family (same light, same thickness of edge, same share of the square), and no two games share
the silhouette or the ground colour. The top left of a cover stays calm (the Beta ribbon), and its left half works under the
text of Carry on.

The ground colours belong to the pictures and are the same in both themes. They are not `--ui-game-<id>`: those differ by theme, and
Crates and Hive are nearly the same amber there. Those variables stay as they are. Crates and Hive need grounds that are clearly
apart, since a wooden crate and honey are close in colour themselves.

Proposals for what they show, to be settled with the drawings:

| Game | Icon | Cover |
|---|---|---|
| Crates | One wooden crate, from the front and a little from above | Pim pushes a crate towards its glowing target |
| Hive | One cell full of honey with a bee on it | Pim as the beekeeper beside a few large cells, one dripping |
| Jewels | One large cut jewel, sparkling | Three jewels of one kind in a line, bursting into light |
| Bubbles | Three bubbles in a cluster, one popping | The cannon shoots a bubble at a cluster of the same colour |
| Escape | One block halfway out through a gate of its colour | A block slides out through its gate, another one waits behind it |

**The owner approves the drawings** on the canvas, each at its real size beside the others, before they go into the app. The small line icons (`icon` in
`games.json`) stay for the picker, the tiles' names and buttons.

`games.json` gets a field for the icon picture; `coverShift` goes if nothing uses it any more. A game without an icon picture shows its line icon on
its colour, one without a cover the same on the tile. The covers are made by scripts today (`README.md` says how); the new
pictures are made in a way that can be repeated too, and `README.md` and `docs/game-frame.md` say what a new game has to bring.

## The picker

One shared part, `GamePicker`, for the three views. A view hands over: the entry for everything ("Overall", "All games"), the
games with a short value each, which one is open, and what to do when one is chosen.

- **The button** shows the open game's icon and name. It stands where the tabs are today: in the bar on `tablet-side` and
  `desktop`, at the bottom on `phone` and `tablet`. On `phone-side` it is in the bar. In Statistics the tabs of the settings
  have that place, so there it is the first thing on the page.
- **It opens** a panel below the button on `tablet-side` and `desktop`, and a `Drawer` elsewhere. In it: the entry for everything,
  the search (from nine games on), "Favorites", "More games". Without favorites there is one group without a title.
- Choosing closes it, and the page starts at the top. It behaves like the app's other overlays: Escape and a tap beside
  it close it, the focus goes in and comes back to the button.
- It is opened over a level too, like the pages themselves, and nothing in it leads away from the level.
- The address keeps the choice as today: `/leaderboard#crates`, `/leaderboard#bubbles-rush`, `/achievements#crates`. All old
  links work. New: `/settings#statistics-crates`.

`PageFrame` and `AppPage` get a place for it beside `tabs`; the settings and the games' own pages keep their tabs.

## Leaderboard

- The picker replaces the tabs. The value is the player's place on the game's own board ("#4"), nothing when there is none.
- **A game with several boards** has a second button beside the picker with the board's name. It opens a list of
  the boards, each with the player's place. It replaces the switch on top of the boards. Choosing another game opens its main board.
- The rest stays: own place, podium, list, how points are counted, all states.

## Achievements

- The picker replaces the tabs. The value is earned of all ("31/58").
- **All games**: the total, recently earned, the **shelf**, almost there, top collectors, and the achievements over all games (today's
  list "All games"; it is missing in the pictures). On phones in this order: total, shelf, almost there, recently earned,
  top collectors, over all games.
- **The shelf**: a small card per game with its ring, name and "31 of 58"; it opens the game. It shows 12 games, 9 on phones
  (3 in a row), then "Show all 24 games", which unfolds the rest in place. The medals per game, today on the overview's cards, are on the game's page.
- **One game**: today's tab as it is, with its total, the buttons to its sections and a card per section.

## Statistics

Stays a tab of the settings. The picker's value is the time played.

- **All games**: the totals (time, days, days in a row), the last 14 days, **time per game** and **your levels** added up over all
  games.
- **Time per game** has a bar for each of the five most played games and one for all the rest together ("19 more games"); with six
  games played or fewer, all have their own. A tap on a bar opens the game, on the rest the picker. "Elsewhere in the
  app" stays a line of its own at the end, without a tap.
- **One game**: the same cards for that game, without time per game. Below its time stands its share of all time, below its days
  how many days were played at all. A game never played gets a `StateCard`.
- As today: the last 14 days can be shown as a table, the levels only appear signed in, the notes stay, and signed out the
  numbers are this device's.
- **Server**: each game in `GET /api/account/stats` also gets its days in a row, its longest run and its last 14 days. The data is there
  (`play_time` has game and day), so there is no migration for it. `localStats` gives the same on the device. An app that gets no
  such fields (an older server) leaves those cards out.

## Goes away

- The large cards of the home page, and with them the sentence that says what a game is, on every layout.
- The strip with a button per game for today's challenge, and the days in a row of each game on phones.
- The Beta ribbon on the home page of phones. The dialog on a game's first visit stays.
- Today's covers.
- The table of levels with a column per game. Games are only compared by time.

## Words

| English | German |
|---|---|
| Carry on | Weiterspielen |
| Favorites · More games · All games · Hidden | Favoriten · Weitere Spiele · Alle Spiele · Ausgeblendet |
| Open today | Heute offen |
| Edit · Done | Bearbeiten · Fertig |
| Find a game | Spiel suchen |
| Star the games you want first. Hidden games keep their progress and leave today's count. | Markiere mit dem Stern, was oben stehen soll. Ausgeblendete Spiele behalten ihren Fortschritt und zählen bei den Tagesaufgaben nicht mit. |
| {n} hidden games | {n} ausgeblendete Spiele |
| All solved. New ones come tomorrow. | Alles gelöst. Morgen gibt es neue. |

"Overall" and the rest are the words the views have now.

## Building it

In this order, each step usable on its own:

1. My games: the store, its syncing and the server's part.
2. `GamePicker`, with the leaderboard as its first view.
3. Achievements.
4. Statistics, with the server's part.
5. The pictures: drawn, approved by the owner, then put in. This does not depend on steps 1 to 4 and can start at once.
6. Home, with editing.
7. The guides: `docs/ui-style.md` and `/dev/ui` (the picker, the tile, the icon; `PageFrame`), `docs/game-frame.md` (what a new
   game needs for these views) and `README.md`.

Home does not wait for the pictures: it is built with today's covers as stand-ins. The release does wait for them. So that nothing
else has to, the work is on a branch of its own, rebased onto `main`, and `main` is fast-forwarded at the end.

Until step 6 nobody can choose favorites, so the picker has one group. Players see the change best as a whole: no release between
the steps.

**Tests** beside the code, as elsewhere: the store and its syncing (the later edit wins, unknown ids, a device never edited), hidden games
left out of the counts, the picker with 5 and 24 games by keyboard, old addresses, the new fields of the statistics in Go
and in `localStats`. Every view is looked at in the five layouts and at 360 × 640, in light and dark, in both languages, with 5
and with 24 games; `/dev/ui` gets made-up games for that.

**Changesets**: `minor feat` for favorites and hiding, `minor feat` for the statistics of one game, `patch improve` for the new
home page and the picker.

## The author's calls

Not discussed with the owner; to be checked when reading:

- Games stay in place while editing and move when Done is pressed.
- The later edit wins as a whole when two devices differ.
- Hidden games stay in the picker, at the end.
- Home settles within two seconds and then keeps its order; lists from another device show at the next visit.
- Another account's sign-in replaces the lists on the device.
- Only opening a level or a run counts as playing, for Carry on.
- The release waits for the new pictures, the building does not.
- The limits: search from nine games, five bars, 12 or 9 on the shelf, one bar for today from 31 games.
- What each game's pictures show, and one icon for both themes.
- What "Goes away" lists for the sentence about each game and the Beta ribbon on phones.
- The layouts `tablet-side` and `phone-side`, which are not drawn.

**Open, for the owner, not needed to start:** whether favorites and the new home page get an announcement in What's new.
