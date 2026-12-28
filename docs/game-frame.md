# The frame every game with levels follows

Crates, Bubbles, Hive, Jewels, Escape and Marbles are built the same way around their levels, so players find the same things in each and the
server treats them alike. A new game with levels follows this frame too; a game that differs needs a reason, written down here.

## What players get

| Part | What it is | Crates | Bubbles | Hive | Jewels | Escape | Marbles |
|---|---|---|---|---|---|---|---|
| Campaign | Levels shipped with the app, in play order | `server/internal/catalog/data/levels.json` (the app downloads it) | `server/internal/catalog/data/bubbles.json` (bundled into the app) | `server/internal/catalog/data/hive.json` (bundled into the app) | `server/internal/catalog/data/jewels.json` (bundled into the app) | `server/internal/catalog/data/escape.json` (bundled into the app) | `server/internal/catalog/data/marbles.json` (bundled into the app) |
| Challenges tab | A switch between **Daily** and **Holidays** (`#daily`, `#holidays`) | `web/src/crates/ui/challenges.tsx` | `web/src/bubbles/ui/challenges.tsx` | `web/src/hive/ui/challenges.tsx` | `web/src/jewels/ui/challenges.ts`, with Rush, Whirl and Lanterns beside them | `web/src/escape/ui/challenges.tsx` | `web/src/marbles/ui/challenges.tsx` |
| Daily challenge | One level a day, the same for everyone, made by the server. A week has a theme and gets harder towards Sunday. The same view in every game (`web/src/shared/hub/Daily.tsx`): today's card, who else plays it (`/api/<game>/daily/<date>/players`, Crates `/api/daily/<date>/players`: the best result first, then those whose days in a row wait), then one week at a time, picked with arrows or a list. A game brings its theme, its results in words and the picture of its week. Earlier days stay playable; a win on the day counts as on time. A reminder on the Levels tab while today's is not won. | `web/src/crates/ui/daily.ts`: seven crates to push onto their goals | `web/src/bubbles/ui/daily.ts`: seven bubbles that pop, growing towards Sunday | `web/src/hive/ui/daily.ts`: seven cells of a comb that fill with honey; Hard to Thursday, Expert from Friday, par within 10 minutes | `web/src/jewels/ui/daily.ts`: seven jewels in a tray, one for each day | `web/src/escape/ui/daily.ts`: seven blocks on a field that slide out; the week's theme is an extra | `web/src/marbles/ui/daily.ts`: seven marbles on the belt that roll off to their trays; the week's theme is an extra |
| Daily results | Per day: the players with a username, ranked, with stars, badges and on time or late | Fewest moves | Most points | Fewest mistakes, wins without a tip first, then the fastest | Most points | Fewest moves | Fewest marbles on the belt |
| Holiday levels | The same holidays, counts and opening days in every game (`web/src/crates/core/holidays.js`), made by the server a month ahead. While a holiday is on, a card on the Levels tab leads to its board on Challenges, Holidays; there the holidays that are over can be picked too. All of it is shared (`web/src/shared/hub/Holidays.tsx`, `HolidayBoard.tsx`); a game says where its levels are. | `web/src/crates/ui/holidays.ts` | `web/src/bubbles/ui/holidays.ts` | `web/src/hive/ui/holidays.ts` | `web/src/jewels/ui/holidays.ts` | `web/src/escape/ui/holidays.ts` | `web/src/marbles/ui/holidays.ts` |
| Synced progress | With sign-in, the device's progress is merged with the account's: per level the best result, a badge once earned, on time once earned, the help cards seen | Fewest moves (with and without a tip apart) | Highest score | Fewest mistakes (with and without a tip apart) and the fastest win; badges Flawless and Swift | Highest score; badges Flawless and Gem Cutter | As Crates | As Crates; the result is the most marbles that lay on the belt, and three stars reach three marbles above par (`core/stars.js`) |
| Leaderboard | A board of its own that adds into the overall one: points per level for its tier, stars and badges (Flawless, Optimal), campaign and released holiday levels in full, daily challenges at half | 12 per tier, 6 per star, 12 per badge | A third: 4, 2, 4 (the casual game) | As Crates: 12 per tier (half with a tip), 6 per star, 12 per badge (Flawless, Swift) | As Bubbles, a third: 4, 2, 4 (badges Flawless and Gem Cutter) | As Crates | As Crates |
| Home page | A tile (tablet, desktop) with the campaign's progress, today's challenge with its tick and the days in a row; an icon on phones with a sign for today's challenge; its mark and button in Today's challenges; and in Carry on the button that continues with the next level (`web/src/home/`). | `web/src/crates/home.ts` | `web/src/bubbles/home.ts` | `web/src/hive/home.ts` | `web/src/jewels/home.ts` | `web/src/escape/home.ts` | `web/src/marbles/home.ts` |
| Workshop | A tab with two views (`shared/hub/Workshop.tsx`): the player's own levels (on the device, synced with the account) at `#workshop`, and the levels other players shared, with a search and a filter, at `#others`. An editor checks a level in a web worker; one that can be won can be played and shared for good (`/api/<game>/levels/…`, table `user_levels` with its `game`). Shared levels count on no leaderboard. | `web/src/crates/editor/`, `/api/levels/…` | `web/src/bubbles/editor/`, `/api/bubbles/levels/…` | `web/src/hive/editor/`, `/api/hive/levels/…` | `web/src/jewels/editor/`, `/api/jewels/levels/…` | `web/src/escape/editor/`, `/api/escape/levels/…` | `web/src/marbles/editor/` (the trays are dealt by the app), `/api/marbles/levels/…` |
| Help | One viewer for every game (`web/src/shared/HelpBook.tsx`): topics with cards, the whole screen on a phone, a dialog with the list of topics beside the card on larger screens. Opened by the player it has its contents; opened by the game (a first level, something new) only the new cards, without a list, with Skip until the last card. Outside the campaign, a level with three new things or more asks first whether to learn them in the campaign (`web/src/shared/MuchNew.tsx`). A game only says which topics and cards it has. | `web/src/crates/game/TutorialDialog.tsx` | `web/src/bubbles/game/HelpDialog.tsx` | `web/src/hive/game/HelpDialog.tsx`, `help-topics.tsx`: a second tab with the solving techniques taught so far; a level shows the techniques it needs with its new clues, and they count as new things | `web/src/jewels/game/HelpDialog.tsx` | `web/src/escape/game/HelpDialog.tsx`: every card plays its scene on a little board (`scenes.ts`) | `web/src/marbles/game/HelpDialog.tsx`: every card plays its scene on a little board (`help-scenes.ts`) |
| Play area | One frame for every game (`web/src/shared/play/PlayFrame.tsx`, `docs/ui-style.md`): the way back, the level's name, its numbers, the board as large as the window lets it, the game's tools, and **More**. The layout follows the window (phone, phone on its side, tablet both ways, desktop) and the left hand. More (`PlayMenu.tsx`) is the same everywhere: the level and what it asks for, How others did (a list for every campaign, daily and holiday level), Help, Restart, Edit a copy once the level is won (not an own one), and the app's pages. A level that is fetched waits, fails and is gone in the same words (`PlayLoad.tsx`); the win and the lost level share `WinDialog.tsx`; an unfinished level is kept on the device (`web/src/shared/play/kept.ts`); an app opened again on a level just won goes on to what follows, the next level or else the overview (`web/src/shared/play/won-level.ts`: a game notes the win with `noteWon` and forgets it at a restart). | `web/src/crates/game/Game.tsx` | `web/src/bubbles/game/Game.tsx`, Zen and Rush `Arcade.tsx` | `web/src/hive/game/Game.tsx` | `web/src/jewels/game/Game.tsx`, the modes `Arcade.tsx` | `web/src/escape/game/Game.tsx` | `web/src/marbles/game/Game.tsx` |
| Feedback | In More of the overview and of the play area, while the server has a GitHub App. The play area gives `PlayMenu` its `state`: the level itself (one of Endless or the Workshop is nowhere else), the moves made and the board as it is, enough to play it again. | `state` in the `menu` of `Game.tsx` | the same, also in `Arcade.tsx` | the same | the same, also in `Arcade.tsx` | the same | the same |
| Pim at the board | He has a job in every game and reacts to what the player does: a move, a mistake, a win, a level lost. In the outfit the player chose; with reduced motion only his face changes. | Pushes the boxes | Works the cannon (`game/crew.js`) | The beekeeper beside the comb (`game/renderer.js`, `keeper.js`) | Watches from a ledge below the board (`game/renderer.js`) | Works the gates from the frame (`game/pim.ts`) | Turns the crank of the belt (`game/renderer.ts`) |
| Achievements | Only the game's own levels count (campaign, endless, daily, holiday). A level a player built, their own or a shared one, counts only for the Workshop's own achievements (building, sharing, playing others' levels), never for the rest. Every achievement and its medals also stand in `server/internal/achievements/current.json`, by which the server lists the players with the most (Top collectors, over all games). | `web/src/crates/achievements.ts`; `Game.tsx` keeps no attempt tracker for `mine` and `shared` | `web/src/bubbles/achievements.ts` counts campaign and endless; `Game` with `builtBy` counts no shot or win. Workshop: Bubble Builder, On Display, Crowd Favourite (`bubblesSolvers` from the server), Explorer; no ratings, so none about them | `web/src/hive/achievements.ts` counts campaign, endless, daily and holiday; Workshop: Comb Builder, On Display, Crowd Favourite (`hiveSolvers` from the server), Explorer | `web/src/jewels/achievements.ts` counts campaign and endless, and the moves of the modes; `Game` with `builtBy` counts nothing. Workshop: Gem Setter, On Display, Crowd Favourite (`jewelsSolvers` from the server), Explorer | `web/src/escape/achievements.ts` counts extras, stars and badges in campaign and endless, what a move does in daily and holiday levels too; Workshop as Hive's (`escapeSolvers` from the server) | `web/src/marbles/achievements.ts`, as Escape's (`marblesSolvers` from the server) |
| Score modes | Modes scored by a number (`web/src/shared/mode-scores.ts`, their card `web/src/shared/hub/ModeView.tsx`) have boards of their own and never count on the overall board | | Zen, Rush | | Classic, Zen, Dig, Rush, Whirl, Lanterns | | |

Levels made on the device (Endless) stay on the device: they are not synced and do not count.

A game still in the works is marked `"beta": true` in `web/public/games.json`: it gets a Beta sign on its tile on the home page (large screens),
and the first time a player opens any of its pages a dialog says that its levels may change and its progress and
scores may be reset (`web/src/shared/BetaNotice.tsx`, once per game and browser). Remove the mark at release.

## The views over all games

Home, Leaderboard, Achievements and Statistics have no code or layout of their own for any game: they take what a new
game hands them, and no component asks which game it is in. A new game brings:

| View | What it needs |
|---|---|
| All of them | Its entry in `web/public/games.json` (title, path, `icon`, the line icon of the picker and the buttons) and its colour `--ui-game-<id>` |
| Home | Its two pictures, each drawn for its size (README, "Adding a game"): `picture`, the square icon for phones, and `cover` with `coverLight` (16:9) for the tiles and Carry on; and its `home.ts` |
| Picker (`web/src/shared/ui/GamePicker.tsx`) | Nothing more: a view hands it each game's name, icon and a short value. Favorites come first, hidden games last |
| Leaderboard | Its boards from `server/internal/leaderboard`: the picker shows the own place on the main one (the one without a `mode`), the others are behind the button beside it. A board with a `mode` also needs its name `mode.<name>` in `web/src/leaderboard/strings.ts` and its icon in `MODE_ICON` (`LeaderboardPage.tsx`); how its points come about is `how.<board>` there and the board in `EXPLAINED` |
| Achievements | Its `Source` (`achievements.register`): that puts it on the shelf and in the picker |
| Statistics | Its time played: `GAMES` in `web/src/shared/playtime.ts`, the name `game.<id>` in `web/src/stats/mine.ts` and its entry in `server/internal/games` (below), which also gives it its levels |

## How it is wired

- **Games on the server**: `server/internal/games` lists each game with its collections in the `levels` table (campaign,
  daily, holiday, others), whether its results are points (`Scored`) and the prefix of its help cards. Progress, the
  achievements' player counts, the leaderboards and the players' own statistics read it. A new game adds an entry there.
- **Generators**: each game's `web/src/<game>/core/server.js` exports what the server runs with Node: the daily level of
  a date and a holiday level (`holidaysAround` comes from Crates' `holidays.js`). `node tools/build-daily.mjs` bundles
  each into `server/internal/daily/` (`gen.js`, `bubbles.js`, `hive.js`, `jewels.js`, `escape.js`, `marbles.js`; `pnpm test:daily` checks they are current). A new game
  adds its entry to `BUNDLES` there and its own file in `server/internal/daily/` (see `bubbles.go` or `hive.go`: fill the week ahead
  and the holidays a month ahead, hourly, beside the other games).
- **Levels made anew**: a level the server has made stays as it is when the generator changes. To have the levels
  already made follow a changed generator (only in a game still in Beta: players' results on them stop counting),
  raise the game's *make*, as Hive has it: `MAKE` in `web/src/hive/core/server.js` and `hiveMake` in
  `server/internal/daily/hive.go`. The make is in every id (`h2daily-…`), so the server makes each level of an older
  make anew, the days and holidays long past too. The old levels are not thrown away: they become the game's
  **Legacy** levels (`MoveHiveLegacy`), each under the id it had, so the results on it stay, in collections of their
  own (`<game>-legacy-daily`, `<game>-legacy-holiday`, and `<game>-legacy` for an old campaign kept as a file beside
  the new one), rated as levels are rated today. The app lists them apart (Hive: Challenges, Legacy; `GET
  /api/hive/legacy`) and they have a leaderboard of their own that adds into no other (`{game, mode: "legacy"}`).
  Tell the players in What's new (an announcement `when` they have played the game).
- **Serving**: `GET /api/<game>/daily` and `GET /api/<game>/holidays` list the released levels (Crates, the first game:
  `/api/daily`, `/api/holidays`); the app keeps the last answer on the device (`web/src/shared/server-list.ts`), so they
  play offline.
- **Progress**: `GET`/`POST /api/<game>/progress` (Crates: `/api/progress`), the same JSON shape for every game:
  `{ best, flawless, optimal, onTime, seen }` (Crates, Escape and Marbles add `assisted`; Hive sends `swift` for `optimal` and adds
  `assisted` and `time`, its fastest wins in seconds; Jewels' `optimal` is its Gem Cutter badge); `best` is moves, points or marbles as the game counts. `seen` only
  grows (every device adds its own); Hive can forget its cards all the same, with a mark in the list that starts a new
  round on every device (`forgetSeen` in `web/src/hive/state/save.ts`).
  The app syncs with `web/src/shared/sync.ts`; the game's save offers `snapshot`, `absorb` and `onChange`.
- **Several tabs**: a store that keeps its data in memory and writes all of it (results, own levels, Endless, a level in play)
  opens it with `openShelf` (`web/src/shared/tabs.ts`): it takes in what another tab wrote,
  when the browser tells of it and before a change of its own, so no tab takes away what another did.
  A new store gets its line in `tabs.test.ts`.
- **Daily results**: `GET /api/<game>/daily/<date>/results` (Crates: `/api/daily/<date>/results`),
  `server/internal/leaderboard/daily.go`.
- **Today's players**: `GET /api/<game>/daily/<date>/players` (Crates: `/api/daily/<date>/players`), `players.go` there: the solvers with their
  days in a row, then those whose days in a row still wait for the day's challenge.
- **Results of any level**: `GET /api/<game>/levels/<id>/results` (campaign, daily, holiday; not the players' own levels), the
  same entries, for "How others did" in the play area.
- **Leaderboard**: a function per game in `server/internal/leaderboard` (see `bubbles.go`, `hive.go`), listed in `ranked`, and a
  "how.<game>" text in `web/src/leaderboard/strings.ts` (and its id in `EXPLAINED`; a mode's board also its "mode.<id>" name). Points are worked out on every request, so changing them needs no
  migration.
