# Changelog

## v1.14.4 (2026-12-31)

### 🐛 Bug fixes

- Marbles and Escape: Pim is no longer cut off, too large and in the wrong place on some screens ([`e1b5529`](https://github.com/MaSch0212/games/commit/e1b552944c9497b05e59039fe06eeb11f8b534c5)) by @claude

## v1.14.3 (2026-12-30)

### 💎 Improvements

- Marbles: at least three full trays of each lane are always seen, and the top of the fourth ([`4c5be5f`](https://github.com/MaSch0212/games/commit/4c5be5f0649b9c8ad9df262e3cd243ffd33fc973)) by @claude

### 🐛 Bug fixes

- Marbles: with many marbles in the funnel they pile up calmly instead of jumping about and lying inside each other ([`6a48ee7`](https://github.com/MaSch0212/games/commit/6a48ee797ace5c694691d585c2bff76397b79d15)) by @MaSch0212
- Hive: the board no longer flickers and the level's name stays in place when it gets its background over a moved or enlarged comb ([`26ee3b5`](https://github.com/MaSch0212/games/commit/26ee3b5a8b04264a1a99953416c2a4c7aefb8984)) by @claude
- Marbles: on a phone the level's number has its room again, also in German: the belt's count has an icon now, and a tap on it says what it means ([`4c5be5f`](https://github.com/MaSch0212/games/commit/4c5be5f0649b9c8ad9df262e3cd243ffd33fc973)) by @claude

## v1.14.2 (2026-12-29)

### 🐛 Bug fixes

- Marbles: the bar between two joined trays also shows while one of them is still out of sight, so you can see why the other one takes no marbles ([`abdaf08`](https://github.com/MaSch0212/games/commit/abdaf08aab35e3e99777645dbc8e73f9675937e1)) by @MaSch0212

## v1.14.1 (2026-12-29)

### 💎 Improvements

- Marbles: doublers can be any width, from one square to the whole row; in the Workshop, drag to set it ([`da477a9`](https://github.com/MaSch0212/games/commit/da477a94be96b4ec9a7357a9cffa1d21cdf581f7)) by @MaSch0212
- Marbles: moons have a drain of their own next to the funnel, which counts them and opens once all are there; they no longer cover the star meter ([`47ebd88`](https://github.com/MaSch0212/games/commit/47ebd8892c8dc2264b767e54af735e8f39ec53b3)) by @MaSch0212

### 🐛 Bug fixes

- Marbles: a doubler doubles the marbles of every box above it, not only of the one right above it, and is no longer a way out, so those boxes need a free way beside it; the campaign, daily and holiday levels with a doubler are made anew ([`515cdfa`](https://github.com/MaSch0212/games/commit/515cdfade72e051f17605a7a200c7d0909bd35ab), [`d984649`](https://github.com/MaSch0212/games/commit/d984649981da4ebf0462ca086a463cd1aec428de)) by @MaSch0212
- What's new: an announcement that has to wait for the server, such as the one for feedback, comes up right after the update together with the others, not only at the next start ([`e81fca7`](https://github.com/MaSch0212/games/commit/e81fca7eec8cf644a77cea087fc7ea3168415f49)) by @MaSch0212
- Holidays: what moves in the background fades out when a level opens and in again after it; a firework no longer stays there in the middle of its burst ([`ef1c4ba`](https://github.com/MaSch0212/games/commit/ef1c4bad0baa44ddb93086c43ae69806cb18bcc9)) by @MaSch0212

## v1.14.0 (2026-12-28)

### ✨ New features

- A new game, Marbles (Beta): open boxes in the right order so that every marble finds its tray and the belt never runs over. 710 levels with 28 extras, daily and holiday challenges, Endless and a Workshop with its own editor ([`4f747be`](https://github.com/MaSch0212/games/commit/4f747be90aa1d02df59db3491e79d43a225337ff), [`0bee752`](https://github.com/MaSch0212/games/commit/0bee75292cf602699a8f344da03861922905a590), [`85d7e8c`](https://github.com/MaSch0212/games/commit/85d7e8cfc016b375a8b957912d13161c2448b370), [`2068fe0`](https://github.com/MaSch0212/games/commit/2068fe04f0e25ad9c9ca71fe4e9ce6949d8de066), [`b4fd730`](https://github.com/MaSch0212/games/commit/b4fd730914299d7a308d701b468dbc74933fe3e5)) by @MaSch0212
- Report a bug or suggest a change right in the app: at the bottom of the home page and in More of every game and level. It becomes a public issue on GitHub, no account needed, and the settings show what became of it. Whoever runs the server sets up a GitHub App for it (README, Feedback); without one nothing of it is shown ([`928f991`](https://github.com/MaSch0212/games/commit/928f9916946a0722afd42d7425a78c9c1f8248fd)) by @MaSch0212

## v1.13.0 (2026-12-28)

### ✨ New features

- Hive: you can swap the left and right mouse button, in the settings or in Hive's help under Controls ([`8200b2b`](https://github.com/MaSch0212/games/commit/8200b2ba5acb93c84fd99a8b39a365f7fdd916d4)) by @claude
- Hive: on a device with a touch screen and a mouse or keyboard, such as a Surface, the Honey/Empty switch is shown too; it can be turned off in the settings ([`a324ef9`](https://github.com/MaSch0212/games/commit/a324ef9e8da541d8ed53b0a13701629b23d41bf2)) by @claude

### 💎 Improvements

- Hive: the campaign's levels come in a more varied order; before, difficulty, size and kind of cells came round again every 30 levels. Your results stay, but some levels have another number, and a few unsolved ones may turn up before the last one you solved ([`82530bb`](https://github.com/MaSch0212/games/commit/82530bb11782a78c3b402fef4db622a18e92211b)) by @claude
- Settings for a single game, such as the arrow buttons in Crates, have a section of their own, with a card for each game ([`8200b2b`](https://github.com/MaSch0212/games/commit/8200b2ba5acb93c84fd99a8b39a365f7fdd916d4), [`204ed45`](https://github.com/MaSch0212/games/commit/204ed45a7461ab930fc75422689faaf605d293ee)) by @claude

### 🐛 Bug fixes

- Hive: a daily challenge solved on its day with a tip no longer turns into solved later, ending your days in a row, on another device or with a second tab open. With an account, marks lost this way come back with the next sync ([`f9f83eb`](https://github.com/MaSch0212/games/commit/f9f83eb35e9b5cb44f514ac15f576775a07c9d1a)) by @claude
- The app closed on a level you have just won and opened again goes on to the next level instead of starting the won one anew, in every game ([`255851b`](https://github.com/MaSch0212/games/commit/255851bbfe7267ee4bed1a8d4de4431cc95552e4)) by @claude

## v1.12.3 (2026-12-26)

### 💎 Improvements

- Jewels: in the modes, jewels change places (or swing back) at once when you move them while others still fall ([`82743cf`](https://github.com/MaSch0212/games/commit/82743cf3e937029d879ab5ed13f617da0cf9f8b7)) by @claude

### 🐛 Bug fixes

- Jewels: in the modes, a swipe on a jewel that is just landing is no longer lost, which happened most on touch screens ([`82743cf`](https://github.com/MaSch0212/games/commit/82743cf3e937029d879ab5ed13f617da0cf9f8b7)) by @claude

## v1.12.2 (2026-12-26)

### 🐛 Bug fixes

- Music loops without falling silent for a moment, most noticeable on iPhone and iPad ([`06a4f80`](https://github.com/MaSch0212/games/commit/06a4f803179026ecc883201f5ee24f2f8f37df54)) by @claude
- Icons and the games' pictures no longer pop in a moment late when you switch between pages ([`dd93d60`](https://github.com/MaSch0212/games/commit/dd93d608fbc0c894681b53afa624beb68eaecd97)) by @claude

## v1.12.1 (2026-12-25)

### 💎 Improvements

- Every sound effect is new and our own: wooden blocks in the menus and in Crates, soft drops in Bubbles, glass in Jewels, heavy blocks in Escape, chimes for stars and achievements, in tune with the music. Switching something on now sounds different from switching it off ([`c101be8`](https://github.com/MaSch0212/games/commit/c101be8f478658dc0fcab8c4148fd98884988a75), [`ae8c650`](https://github.com/MaSch0212/games/commit/ae8c650134cc47a068bbd279d8afcbb365efbcf3)) by @MaSch0212
- The menus and every game have their own music now, calm and about four minutes long, with a quieter version for Zen and a faster one for Rush. A track goes on where it left off instead of starting over with every visit ([`047794e`](https://github.com/MaSch0212/games/commit/047794e5cb9765bef03a0c677ada7bcdd9b82ba5)) by @MaSch0212
- Jewels: in Classic, Zen, Dig, Rush, Whirl and Lanterns you can move jewels that lie still while others fall. If they make a line, it joins the chain and gives more points ([`4acf231`](https://github.com/MaSch0212/games/commit/4acf231f450136b1073b0a600d2425dd3042daa6)) by @MaSch0212

### 🐛 Bug fixes

- Jewels: a quick move no longer skips the animation of the one before, so the board does not change under your finger ([`4acf231`](https://github.com/MaSch0212/games/commit/4acf231f450136b1073b0a600d2425dd3042daa6)) by @MaSch0212
- Music starts as soon as the page is loaded where the browser allows it, and no longer stays silent after a first swipe ([`1713421`](https://github.com/MaSch0212/games/commit/1713421f2c517d5b26e53b35763e3831380d773a)) by @MaSch0212

## v1.12.0 (2026-12-25)

### ✨ New features

- A new game, Jewels (Beta): swap or turn jewels to line up three, with 240 levels, puzzles, a daily challenge, holiday levels, Endless, a level editor, and six modes with leaderboards of their own: Classic, Zen, Dig, Rush, Whirl and Lanterns ([`befe100`](https://github.com/MaSch0212/games/commit/befe100210a5d7df1a24a077a34f41d1eb87b683), [`c9ffcb8`](https://github.com/MaSch0212/games/commit/c9ffcb84f1caac51d8fb2432edfb2faaf971a122), [`bd2eb86`](https://github.com/MaSch0212/games/commit/bd2eb86fefa20ac75afae781611bb635761926c5), [`73412c5`](https://github.com/MaSch0212/games/commit/73412c50697cfbdd665df0acc91475cacf877029), [`2e15822`](https://github.com/MaSch0212/games/commit/2e1582248c0e34587fc461ecb8d3dad5779acf3f)) by @MaSch0212
- Escape, a new game (Beta): drag every coloured block out of the field, through an exit of its own colour. 710 levels with ice, crates, locks, bombs, paint and more, a daily challenge, holiday levels, Endless, a level editor, achievements and a leaderboard. ([`8bf8b8d`](https://github.com/MaSch0212/games/commit/8bf8b8d05a51a49d8e37c7400ec8baa23daedd15), [`6b40379`](https://github.com/MaSch0212/games/commit/6b40379081a832e702c9ca9a91848a8e33f2a059)) by @MaSch0212
- Favorites and hidden games: Edit on the home page puts the games you like first and hides those you don't play and, with an account, does so on all your devices. ([`9ddb39c`](https://github.com/MaSch0212/games/commit/9ddb39c1d0e740db7dcbbf6f8a216d4afb08ce19), [`37bee45`](https://github.com/MaSch0212/games/commit/37bee45ab1a74676ff1fa39c519c65c06a02f5ef)) by @MaSch0212
- Statistics for each game on its own: time, days in a row, the last 14 days and its levels. ([`9ddb39c`](https://github.com/MaSch0212/games/commit/9ddb39c1d0e740db7dcbbf6f8a216d4afb08ce19)) by @MaSch0212

### 💎 Improvements

- Crates and Bubbles have a Restart button beside the board again on phones and tablets, next to More (in landscape below it, with arrow buttons on a phone above it). Like the one under More, it asks before you lose anything ([`010951e`](https://github.com/MaSch0212/games/commit/010951e6d463ac6f25bc03a730f4b129d68c651e), [`21d1aa2`](https://github.com/MaSch0212/games/commit/21d1aa291e7018411bc3ca0f9ee8e836a84d7559)) by @claude
- Bubbles: the small shapes on the colours are now off, for a calmer picture. If you need them to tell the colours apart, turn on "Shapes on colours" in Settings. ([`203dd01`](https://github.com/MaSch0212/games/commit/203dd012ca7c4df38029c1b47da811bd6002aae5)) by @MaSch0212
- Tap the badges on the win screen to see what each one means and how to earn it ([`9b07043`](https://github.com/MaSch0212/games/commit/9b07043560f40e8c0a8ab67ea0d65e2bead09e06)) by @MaSch0212
- Bubbles and Hive are out of beta: their levels, your progress and your scores are here to stay ([`4cbb66d`](https://github.com/MaSch0212/games/commit/4cbb66dd60c9f48c750bab2b8df16aaf089b7364)) by @MaSch0212
- A calmer home page with new pictures, and one button to choose the game in the leaderboard, achievements and statistics. ([`9ddb39c`](https://github.com/MaSch0212/games/commit/9ddb39c1d0e740db7dcbbf6f8a216d4afb08ce19)) by @MaSch0212
- At Christmas there is snow on more cards: on the leaderboard, the achievements and the statistics too. ([`37bee45`](https://github.com/MaSch0212/games/commit/37bee45ab1a74676ff1fa39c519c65c06a02f5ef)) by @MaSch0212

### 🐛 Bug fixes

- Your own levels: checking a level on one device no longer overwrites a newer edit from another, and no longer moves it to the top of your drafts ([`428935f`](https://github.com/MaSch0212/games/commit/428935f4983ff01c5f4245f201fec5b5970a7fea)) by @MaSch0212
- The question whether you want to sign in is on the home page at the very first start again, not only from the second visit on ([`7c51571`](https://github.com/MaSch0212/games/commit/7c51571c5b980d8d245b30479471690f94b0c475)) by @MaSch0212

## v1.11.1 (2026-12-24)

### 💎 Improvements

- Hive's help is much easier to understand: every clue is explained step by step on a small board, in short, simple sentences, and it shows what a mistake is and how you win ([`0094f82`](https://github.com/MaSch0212/games/commit/0094f8229210fd517ac17fd48c9f02ec950d5949)) by @claude
- The help of Crates and Bubbles uses simpler words, lists the controls clearly, and Crates shows a red cross where a move is not possible ([`0094f82`](https://github.com/MaSch0212/games/commit/0094f8229210fd517ac17fd48c9f02ec950d5949)) by @claude

## v1.11.0 (2026-12-24)

### ✨ New features

- A Crates level left in the middle is as it was when you open it again. ([`ea33585`](https://github.com/MaSch0212/games/commit/ea33585a457a501c701e4580218ce89bbeddacd0)) by @MaSch0212
- A Bubbles level left in the middle goes on where it was, on the same device. ([`b4a61e3`](https://github.com/MaSch0212/games/commit/b4a61e315134238631f0ef9bc9272c6189c697e4)) by @MaSch0212
- The home page is new: today's challenges of every game on top, and each game's card continues with your next level at once. ([`e98f4f2`](https://github.com/MaSch0212/games/commit/e98f4f20b275d2e0005555664f4264bf6978bec7), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- Endless has Options for its new levels in all three games: the sizes they may have, and either a surprise mix without what you don't like or only what you pick. They replace Play custom. ([`019b5f3`](https://github.com/MaSch0212/games/commit/019b5f35ac00912b0682c47dca314103e84b3af8)) by @MaSch0212
- The Workshop is rebuilt in all three games: your drafts and your shared levels stand apart, a draft can be shared right from its card and the link to a shared level copied, and the levels of other players have their own page, where you can search by level or player, filter by difficulty and your own result, and sort them. ([`9a36922`](https://github.com/MaSch0212/games/commit/9a369224d924c5e00e9499abfcf4dd96e48ecbc6)) by @MaSch0212
- The daily challenges have a new look in all three games: today's level, a list of who else plays it today with their days in a row, and the week as seven crates, bubbles or cells that turn solved when you come back from winning one. ([`01a9818`](https://github.com/MaSch0212/games/commit/01a981851b1d7d152b0e94ecafdca6fecc7fa1e3)) by @MaSch0212
- The leaderboard is new: your own place comes first, with how far it is to the next player, the first three stand on a podium, and you can choose your username right there. ([`d6be185`](https://github.com/MaSch0212/games/commit/d6be18570d42276a6ada154e5aa59536d1344635), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- Achievements: see which ones you have almost reached, and the players with the most of them (Top collectors). ([`b9eb94a`](https://github.com/MaSch0212/games/commit/b9eb94a9a309d80070f03fa793e7c8657e5c6a2b), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- Crates: in the level editor the room grows where you draw and shrinks when you wall off its edge, instead of a width and height to set. Two fingers or the mouse wheel bring a large room closer. ([`80a92b8`](https://github.com/MaSch0212/games/commit/80a92b81b06a07702e8a96b90a8393996135c8c4), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- Crates: the level editor can clear the board, explains itself under How it works, and its Generate takes a range of difficulties, the size and the features, as in Endless. ([`80a92b8`](https://github.com/MaSch0212/games/commit/80a92b81b06a07702e8a96b90a8393996135c8c4), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- Hive can be played with the keyboard: the arrow keys choose a cap, H says honey, E says empty (see Controls in Help) ([`92a35ad`](https://github.com/MaSch0212/games/commit/92a35ad46a9174ff57464064840ef6e994991eed)) by @MaSch0212

### 💎 Improvements

- Crates has a new play area: far more room for the board, everything else behind one More button, and a layout of its own for phones, tablets and desktops, for either hand. ([`ea33585`](https://github.com/MaSch0212/games/commit/ea33585a457a501c701e4580218ce89bbeddacd0)) by @MaSch0212
- How others did is now shown on every campaign, daily and holiday level of all three games, not only on the daily ones. ([`ea33585`](https://github.com/MaSch0212/games/commit/ea33585a457a501c701e4580218ce89bbeddacd0), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- Bubbles has a new play area: the board fills a phone's screen, what is left stands on the cannon, power-ups have a button of their own, and everything else waits under More. ([`b4a61e3`](https://github.com/MaSch0212/games/commit/b4a61e315134238631f0ef9bc9272c6189c697e4)) by @MaSch0212
- Bubbles: tapping the cannon swaps too, and with the controls on the left the next bubble waits on the left. ([`b4a61e3`](https://github.com/MaSch0212/games/commit/b4a61e315134238631f0ef9bc9272c6189c697e4)) by @MaSch0212
- Bubbles Zen and Rush have the new play area too: Rush's clock now stands still while a menu or the settings are open, and the end of a run shows your place on the leaderboard. ([`dafbb25`](https://github.com/MaSch0212/games/commit/dafbb25fd983277e994ceb6061a58964abb3ac25)) by @MaSch0212
- Hive has a new play area: the comb fills the whole screen, everything else is behind one More button, and phones, tablets and desktops each have a layout of their own, for either hand. ([`60e49d4`](https://github.com/MaSch0212/games/commit/60e49d400e405e6ea4cb3b1966d2e2a3324de22d)) by @MaSch0212
- Hive: a tip or a mistake is explained beside the comb without covering the caps it is about, and "Understood" closes the words while the highlight stays. ([`60e49d4`](https://github.com/MaSch0212/games/commit/60e49d400e405e6ea4cb3b1966d2e2a3324de22d)) by @MaSch0212
- A level that does not load says so in plain words and can be tried again, and a shared level its player took back says that it is gone, in all three games. ([`2f2457f`](https://github.com/MaSch0212/games/commit/2f2457f8f503fdff3fbcd8b756dfd57d6a25cc3a)) by @MaSch0212
- Crates: the Easter egg hunt is gone; finding an egg in every third level took too long. The Easter levels, decorations and outfit stay, and nothing you earned is lost. ([`c44a070`](https://github.com/MaSch0212/games/commit/c44a07045636fc8c7281a01dfa0cbe736e3cd2c5)) by @MaSch0212
- The overviews of the three games have a new look that fits phones, tablets and desktops: the next level with its picture, today’s challenge and your totals first, then all levels with their stars and badges, and a button that takes you to where you are. ([`60ac5d0`](https://github.com/MaSch0212/games/commit/60ac5d0cf223345f0ed1d4204cbeb03b6f3afa3f)) by @MaSch0212
- Signing in, choosing a username, a new version and installing no longer come as dialogs: the home page shows them as cards, one at a time, and a question you closed does not come back. ([`e98f4f2`](https://github.com/MaSch0212/games/commit/e98f4f20b275d2e0005555664f4264bf6978bec7), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- Hive: Legacy looks new: its three collections and the difficulties to filter by are one tap away, the old daily challenges are grouped by month and the newest come first. ([`19f6b0d`](https://github.com/MaSch0212/games/commit/19f6b0d21f1db2013faaf951860bdc0def735451)) by @MaSch0212
- Bubbles: Zen is under Endless now (who has played it before is told once), and Zen and Rush show your points or best time, the first of the leaderboard and the rules at a glance. ([`e2781cc`](https://github.com/MaSch0212/games/commit/e2781ccb53a66b7a4e97e25e1362c77e460024fa), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- Endless: New level goes by your difficulty and Options every time, after a win too. Before, the level after one made with Play custom was made the same way. ([`019b5f3`](https://github.com/MaSch0212/games/commit/019b5f35ac00912b0682c47dca314103e84b3af8)) by @MaSch0212
- Hive: Extreme is now on the difficulty bar of Endless, after Master. It only comes when you pull the bar there. ([`019b5f3`](https://github.com/MaSch0212/games/commit/019b5f35ac00912b0682c47dca314103e84b3af8)) by @MaSch0212
- Crates: Your year (27 December to 7 January) is now a card on the Levels tab that opens your numbers. ([`27fdc81`](https://github.com/MaSch0212/games/commit/27fdc81a0f510d2111cebf7b9224a66f9edd3612)) by @MaSch0212
- The holiday levels have a new look: while a holiday is on, a card on the Levels tab leads to its board, and Challenges, Holidays lists all holidays so far, with how many you solved. Coming back from a holiday level shows the same holiday again. ([`27fdc81`](https://github.com/MaSch0212/games/commit/27fdc81a0f510d2111cebf7b9224a66f9edd3612)) by @MaSch0212
- Achievements pop up in the new look: a tap anywhere opens them, they wait while the mouse is on them and keep clear of the way back. ([`acf028a`](https://github.com/MaSch0212/games/commit/acf028aa637da3ea44c05783f9934ad8ac7fd1ff), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- The question about sound at the first start: both sliders already stand at a good volume, and a tap on the speaker turns the sound on. ([`8a80126`](https://github.com/MaSch0212/games/commit/8a8012625259cd1a1ac4a64248cc1d07ff7ae699), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- What's new is in the new look: a card per announcement with Back and Next, and on a phone on its side the picture and the buttons stay while the text scrolls. ([`4cd2ab3`](https://github.com/MaSch0212/games/commit/4cd2ab3a18c9050c102c0bc7f449e85f3db049b2), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- The help of every game has the new look: raised buttons, a round cross, on a phone nothing is cut off any more, and Back stays in its place on the first card. ([`8af6b58`](https://github.com/MaSch0212/games/commit/8af6b586c88f5bb4ece29e14ce6c7b1cafa56ba4), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- The settings are new and in four tabs: General, now also with the arrow buttons of Crates, Pim with his wardrobe, your account with your username, and your statistics, with the levels of all games in one table. A tap on a day shows how long you played. ([`257abe7`](https://github.com/MaSch0212/games/commit/257abe7a7e3af1ed72653ba6caa2484b9019eede), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- The achievements have a new look: a card per game, buttons that lead to each section, and a tap on an achievement shows what each of its medals needs. ([`b9eb94a`](https://github.com/MaSch0212/games/commit/b9eb94a9a309d80070f03fa793e7c8657e5c6a2b), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- Stars have a dark outline and a star not earned is only an outline, so a result can be told at a glance, in the lists, the level's menu and when a level is won. ([`01fe9fe`](https://github.com/MaSch0212/games/commit/01fe9feaa0cfca4b2a32ac2d31475c928355f2f2)) by @MaSch0212
- Crates: a tip points with a large golden arrow, so the move it means is seen at once. ([`bd79216`](https://github.com/MaSch0212/games/commit/bd79216f2d856a960ed310af1da76bc83d29baef)) by @MaSch0212
- English dates are written the same way everywhere, with the day first: 23 December, 21 – 27 Dec. ([`315e08a`](https://github.com/MaSch0212/games/commit/315e08ab74ad11069831a2a3e7f677673ea64674)) by @MaSch0212
- Hive: the level editor is new. The comb has the whole screen, every cell and clue has its name, Erase takes away cells and line clues, there is a Redo, Generate has the same options as Endless, and leaving asks whether to save. ([`3604e38`](https://github.com/MaSch0212/games/commit/3604e3895ad2721b5caf3d9caadf705f15663c94)) by @MaSch0212
- Crates: the level editor has a new look. The level fills the screen on a phone, a tablet and a computer, the tiles you need most are at hand, and Undo, Redo and Erase have buttons of their own. ([`80a92b8`](https://github.com/MaSch0212/games/commit/80a92b81b06a07702e8a96b90a8393996135c8c4), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- Crates: when you share a level from the Workshop, you can still change its name first. ([`80a92b8`](https://github.com/MaSch0212/games/commit/80a92b81b06a07702e8a96b90a8393996135c8c4), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- Bubbles: the level editor is new. The board fills the screen, the colours are always at hand and every kind of bubble has its name; the level's name, check and difficulty stand at the top. Undo now also brings back a cleared board, the shots before a shuffle and the power meter, and leaving with unsaved changes asks first. ([`cae1a96`](https://github.com/MaSch0212/games/commit/cae1a96e92f0c2c5a3bcf9c1d7872548e2b47f88)) by @MaSch0212
- Bubbles: when you share a level from the Workshop, you see its picture and can still change its name. ([`cae1a96`](https://github.com/MaSch0212/games/commit/cae1a96e92f0c2c5a3bcf9c1d7872548e2b47f88)) by @MaSch0212
- Crates: the pictures of levels are dressed up for the holidays too, with presents, eggs or pumpkins, and Pim wears his outfit in them. ([`8193264`](https://github.com/MaSch0212/games/commit/81932649b43513c70fd7793e92aaf7fff6cecb9f)) by @MaSch0212
- Crates and Bubbles: the overview shows which level you left in the middle, and Next up goes on with it. ([`f9c8e79`](https://github.com/MaSch0212/games/commit/f9c8e7948591d69644db3c3af432b2f40702480e)) by @MaSch0212
- On iPhone and iPad, the installed app reaches up under the status bar again, instead of a plain strip of colour at the top. If the strip stays, the app has to be added to the home screen again; sign in first, so your progress is kept. ([`f685430`](https://github.com/MaSch0212/games/commit/f6854304dbbaf36765656b6723dacb97db70bc5d)) by @MaSch0212
- The highlight of tabs, of switches such as Daily and Holidays, and of the level filters slides to the one you choose. ([`556af83`](https://github.com/MaSch0212/games/commit/556af83adb6a432f4c5c9387811b804fcb922bb1)) by @MaSch0212
- On a phone, More in a level and the panels of the level editors slide out when they close. ([`6b616b6`](https://github.com/MaSch0212/games/commit/6b616b638bfe2a1134a1bdb0ed8b7009035bec13)) by @MaSch0212
- Hive: tapping the honey sign ("8 left") highlights every cap still closed, and while anything is highlighted a Clear button (C on the keyboard) turns it all off at once. ([`7b44aa6`](https://github.com/MaSch0212/games/commit/7b44aa6ce4ed62dae784d1ab4d6097ff2d585080)) by @MaSch0212
- Bubbles: the "6 more rows" label at the top of the board is gone; it covered the bubbles behind it. ([`f002a8e`](https://github.com/MaSch0212/games/commit/f002a8e023c9a2edec412d3a0578a23bceaae479)) by @MaSch0212
- Bubbles: when a level can no longer be won, one Undo goes back to the last board that still has a chance, and says how many shots that takes back. ([`585ee72`](https://github.com/MaSch0212/games/commit/585ee7204e64932d5f669a858d8a35b9dceaf072)) by @MaSch0212
- Crates: the Workshop's level pictures show a level as it was built, also at a holiday. ([`4cc71fd`](https://github.com/MaSch0212/games/commit/4cc71fd90da7e2d799e4d3057f3ee253cc340395)) by @MaSch0212
- On holidays the first card of the home page still says that it holds today's challenges, below the greeting ([`63f0ef2`](https://github.com/MaSch0212/games/commit/63f0ef2db0b13d8aac8f0dcee773194ff3befd33)) by @MaSch0212
- The level filter is a list in words: every choice says which of your solved levels it shows and how many they are, and choosing one no longer moves the page ([`bba96cb`](https://github.com/MaSch0212/games/commit/bba96cb4c171a95df991695cab5b15f0b8ff87ff)) by @MaSch0212
- Hive: once all the honey is found, a card says that every cap left is empty and the switch goes to empty by itself and stays there; the first level opens with three short cards instead of eight ([`8a6d8bf`](https://github.com/MaSch0212/games/commit/8a6d8bf19f7f13cbe8d509e3874285e136c29eea), [`a51bc0f`](https://github.com/MaSch0212/games/commit/a51bc0ff71851b6d9001b801b07e83bfc7082403)) by @MaSch0212
- Hive: while no tip is ready, its button counts down to the next one, and a tap says how tips come ([`8a6d8bf`](https://github.com/MaSch0212/games/commit/8a6d8bf19f7f13cbe8d509e3874285e136c29eea)) by @MaSch0212
- Crates' level editor: on phones and tablets every tile has its name below it; with a mouse, a card says what the tile under it is and does ([`d01c324`](https://github.com/MaSch0212/games/commit/d01c324c308deaa463006eecbbae8542d754a99d)) by @MaSch0212

### 🐛 Bug fixes

- Crates and Bubbles: the keys no longer reach the level beneath a dialog such as the first start's sound setup or the notice that a game is in beta. ([`fa61696`](https://github.com/MaSch0212/games/commit/fa61696c5e6295c3fdfdbce101709452e8aeb107), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- Bubbles: Undo no longer takes back the last shot of a level just won, while its win is still counted. ([`a1a66ec`](https://github.com/MaSch0212/games/commit/a1a66ec00827f1b2f14118d6d1aad2deda47876a), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- A device whose clock is wrong now opens the right daily challenge, and its days in a row are kept; a new day begins right at midnight while the page is open. ([`17575ad`](https://github.com/MaSch0212/games/commit/17575ad4a35546ac356d75f47564de6d09965798)) by @MaSch0212
- A speaker button whose slider stands at 0 turns the sound on again instead of doing nothing. ([`8a80126`](https://github.com/MaSch0212/games/commit/8a8012625259cd1a1ac4a64248cc1d07ff7ae699), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- Bubbles Rush: changing the language or signing in from the settings over a run asks before it ends the run. ([`257abe7`](https://github.com/MaSch0212/games/commit/257abe7a7e3af1ed72653ba6caa2484b9019eede), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- Lists of levels keep their place when the window gets another size or the device is turned, and no longer end after the first 48 levels. ([`92e66b7`](https://github.com/MaSch0212/games/commit/92e66b7bdcfa3b9a3af10e8f44b9245c91fd4756), [`c32fd54`](https://github.com/MaSch0212/games/commit/c32fd5407e3dc07644bc45f9d82dc6bbebbb465f)) by @MaSch0212
- Bubbles and Hive can be played when the browser stores nothing: the notice that a game is in beta closes then too. ([`ca8585f`](https://github.com/MaSch0212/games/commit/ca8585fe831a2636f4d2dfccaaba569ad6511630)) by @MaSch0212
- Level editors: a level changed on another device is no longer overwritten by the older version still open here, and one deleted there while you work on it is saved as a new level. ([`773d31b`](https://github.com/MaSch0212/games/commit/773d31b05c70cf4b0c71f82354af072ca5078921)) by @MaSch0212
- Bubbles and Hive, level editor: drawing or erasing with a fast drag no longer leaves gaps. ([`85f4575`](https://github.com/MaSch0212/games/commit/85f457522997cfda67832420b0038eb23d8a0d2b)) by @MaSch0212
- Crates: sharing a level fills in your username, as in Bubbles and Hive. ([`b9dac46`](https://github.com/MaSch0212/games/commit/b9dac46ea989635f7baf1090db5945ce73302206)) by @MaSch0212
- Bubbles and Hive: an Endless level no longer says that how others did didn't load; it is only on your device, so nobody else plays it. ([`01f3dec`](https://github.com/MaSch0212/games/commit/01f3decfd3395445bc7a2b0b13caa54d65f39a67), [`7fb4044`](https://github.com/MaSch0212/games/commit/7fb40440814469b70708a8daa742d9791783c472)) by @MaSch0212
- Crates: cancelling New level after winning an Endless level brings you back to the win. ([`83155b6`](https://github.com/MaSch0212/games/commit/83155b6777eabe8a5674704784f5303fd25bdaf4), [`7fb4044`](https://github.com/MaSch0212/games/commit/7fb40440814469b70708a8daa742d9791783c472)) by @MaSch0212
- Bubbles: a win counts from its last shot on, also when you leave the level or close the app before the bubbles have fallen. ([`ab6f313`](https://github.com/MaSch0212/games/commit/ab6f313f12734b7c30e163bd4e0e6365af9269ca), [`7fb4044`](https://github.com/MaSch0212/games/commit/7fb40440814469b70708a8daa742d9791783c472)) by @MaSch0212
- Bubbles: leaving a level, Zen or Rush while a shot flies no longer plays its sounds over the next page. ([`ab6f313`](https://github.com/MaSch0212/games/commit/ab6f313f12734b7c30e163bd4e0e6365af9269ca), [`7fb4044`](https://github.com/MaSch0212/games/commit/7fb40440814469b70708a8daa742d9791783c472)) by @MaSch0212
- Bubbles: with the keyboard, Tab now reaches More, Back, Undo and Swap, and Space and Enter press them; bubbles are swapped with S or X. ([`6659535`](https://github.com/MaSch0212/games/commit/6659535b670878185130d6917b161c857a407cd7), [`7fb4044`](https://github.com/MaSch0212/games/commit/7fb40440814469b70708a8daa742d9791783c472)) by @MaSch0212
- Bubbles and Hive: a sync no longer starts the level of your own you are playing anew, nor closes its win. ([`f5b6546`](https://github.com/MaSch0212/games/commit/f5b6546d0ce0ab12315334302ab657895aaa7810), [`7fb4044`](https://github.com/MaSch0212/games/commit/7fb40440814469b70708a8daa742d9791783c472)) by @MaSch0212
- The app open in two tabs keeps what you did in both: wins, your own levels, Endless levels and Zen points no longer go missing, and each tab shows what the other did. ([`5dbddb3`](https://github.com/MaSch0212/games/commit/5dbddb3eefaa9ee57801a8c9e0162d887c4ba287)) by @MaSch0212
- On iPhone and iPad the background stays still when a page bounces at its top or bottom, without a line across it. ([`66407e2`](https://github.com/MaSch0212/games/commit/66407e2c9460544629310f561f472503b148364f)) by @MaSch0212
- Hive: the Honey/Empty switch no longer misses taps that follow each other quickly. ([`7b44aa6`](https://github.com/MaSch0212/games/commit/7b44aa6ce4ed62dae784d1ab4d6097ff2d585080)) by @MaSch0212
- Crates: the small tile pictures in the daily challenges and the level editor no longer have a holiday's snow on them. ([`9fdaf61`](https://github.com/MaSch0212/games/commit/9fdaf6167f227b0a2345cb5ba60225749ca1a71d)) by @MaSch0212
- Going on to the next level no longer fills the browser's history: the way back leads to the overview. ([`7095efd`](https://github.com/MaSch0212/games/commit/7095efdba643f7ffc3063d731e1a8de493501348)) by @MaSch0212
- The browser's and the phone's way back closes an open menu or window first, before it leaves the level. ([`7095efd`](https://github.com/MaSch0212/games/commit/7095efdba643f7ffc3063d731e1a8de493501348)) by @MaSch0212
- The way back can be tapped at once while a paused level shows its menu. ([`7095efd`](https://github.com/MaSch0212/games/commit/7095efdba643f7ffc3063d731e1a8de493501348)) by @MaSch0212
- Crates: a double tap on New level no longer moves Pim on the new board. ([`14938ec`](https://github.com/MaSch0212/games/commit/14938ec21c3cb9e811907524cb6acdceecbe28fa)) by @MaSch0212
- Hive: Clear also ends the highlight of a tip that was closed. ([`14938ec`](https://github.com/MaSch0212/games/commit/14938ec21c3cb9e811907524cb6acdceecbe28fa)) by @MaSch0212
- Holiday looks stay out of the help's scenes, the Bubbles editor and the pictures of a level about to be shared. ([`50f36f0`](https://github.com/MaSch0212/games/commit/50f36f0360b6a940195b65c0d7473ce8c1f183b0)) by @MaSch0212
- A username that is not allowed says why instead of only blocking Save. ([`14938ec`](https://github.com/MaSch0212/games/commit/14938ec21c3cb9e811907524cb6acdceecbe28fa)) by @MaSch0212
- Bubbles: the rules of Zen and Rush are back in their help. ([`40eb504`](https://github.com/MaSch0212/games/commit/40eb5045be57d7d181768d165b3b226b7f644d49)) by @MaSch0212
- Many texts are clearer and use the same words everywhere, such as restart, arrow buttons, target and guide. ([`40eb504`](https://github.com/MaSch0212/games/commit/40eb5045be57d7d181768d165b3b226b7f644d49)) by @MaSch0212
- The Everywhere achievement counts this device only while you are signed in. ([`14938ec`](https://github.com/MaSch0212/games/commit/14938ec21c3cb9e811907524cb6acdceecbe28fa)) by @MaSch0212
- Small screens: the arrow buttons no longer cover Undo, level titles are readable beside them, and names, counts and pictures are no longer cut off. ([`7a463d8`](https://github.com/MaSch0212/games/commit/7a463d8a77b130a6e66b9cb89b87d748d7b11f9b)) by @MaSch0212
- Crates: with the arrow buttons on, Undo is no longer twice as tall when it stands alone beside More. ([`b606a74`](https://github.com/MaSch0212/games/commit/b606a743b371a568ba1fed59beae9d969c57203f)) by @MaSch0212
- On a phone on its side, Hive's More menu fits the screen: its last row is no longer cut off ([`905a1e5`](https://github.com/MaSch0212/games/commit/905a1e536cb9148d8e2ee5ebaa211a79560c6246)) by @MaSch0212
- On the smallest phones a win's numbers stay in their box, dates and words are no longer cut in two, and a menu never covers its own button ([`b140284`](https://github.com/MaSch0212/games/commit/b1402843869932020c507a5add9108d8f4606101)) by @MaSch0212

## v1.10.0 (2026-12-22)

### ✨ New features

- Hive: a tip now says which solving technique it uses and how to think ([`02ca2de`](https://github.com/MaSch0212/games/commit/02ca2dee6eb78951a3e54dae1625ee02886c6014), [`02a4e39`](https://github.com/MaSch0212/games/commit/02a4e398bc43ed7086221f3e99541e6a67c9e73a), [`f903322`](https://github.com/MaSch0212/games/commit/f903322998df4f1b940c51f93e9294aa5f267e3b)) by @MaSch0212
- A statistics page for admins (/admin/stats): players per day, retention and weekly cohorts, hours played per game, day and month, the campaign funnel, daily challenges, ratings and more. Make a player an admin with `games-server -admin <username>`. For it, the app now sends the time played per game and day with a random id of the device, nothing else about it ([`d669800`](https://github.com/MaSch0212/games/commit/d6698008a6e49ccb3ac0b4be86776f7f7c6d9070)) by @claude
- Your statistics in the settings: time played per game, days played, your streak and the last two weeks; signed in, over all your devices with your levels per game ([`d669800`](https://github.com/MaSch0212/games/commit/d6698008a6e49ccb3ac0b4be86776f7f7c6d9070)) by @claude
- Hive: after a mistake the clues your move went against are rimmed in red, and a note says what the cap holds and why. It stays until your next move or until you hide it ([`5215760`](https://github.com/MaSch0212/games/commit/5215760e759b002526f3449660be42dd020fa1ab)) by @MaSch0212
- Hive: the strategy guide explains every technique with worked examples, one for each variation of it, told step by step with arrows on the board; a tip's "How it works" opens the example that fits it ([`493cd87`](https://github.com/MaSch0212/games/commit/493cd879af508e05ae275b777d11d70fe117b88d)) by @MaSch0212
- Hive: a press on any number in the comb lights up the cells it counts, like the numbers beside the comb and the honey counts already did. It helps most on octagons and blocks, where it is hard to see which cells touch. ([`9703097`](https://github.com/MaSch0212/games/commit/97030973ab12d86f16333c392469c68ce743ef9c)) by @MaSch0212
- Hive: Extreme, a difficulty above Master for Endless. Choose it in "Play custom": a Master with more hard steps, at least three of the hardest kind, which may follow each other directly. It always has every kind of clue and counts as Master. ([`a328374`](https://github.com/MaSch0212/games/commit/a328374f8290da70570ea54b9a51e46c1414e887)) by @MaSch0212
- Hive: "Play custom" in Endless lets you choose the comb's size (small, medium, large, huge), or leaves it to the difficulty as before. ([`a328374`](https://github.com/MaSch0212/games/commit/a328374f8290da70570ea54b9a51e46c1414e887)) by @MaSch0212
- Hive: levels harder than a Master are marked: Extreme (in Endless and Legacy) and Unfair (Legacy levels that cannot be solved without trying a cap out). ([`6390981`](https://github.com/MaSch0212/games/commit/6390981a5c9326d602da13c174b837ff4a4420a0)) by @MaSch0212
- Hive: the levels from before the difficulty was reworked are kept as Legacy levels, with your results on them. Challenges has a new view, Legacy, with the old campaign (all 710 levels open), the old daily challenges and the old holiday levels, and Hive's leaderboard has a Legacy board for them. They are rated by today's rules. ([`6390981`](https://github.com/MaSch0212/games/commit/6390981a5c9326d602da13c174b837ff4a4420a0)) by @MaSch0212
- Hive: the help explains the Trial technique, with a worked example, once you start a level that needs it, and a tip on such a step names it and shows the clues to follow. ([`6390981`](https://github.com/MaSch0212/games/commit/6390981a5c9326d602da13c174b837ff4a4420a0)) by @MaSch0212

### 💎 Improvements

- Hive: the daily, holiday and endless levels are fairer. Each difficulty now limits what one step asks: Easy one clue at a time, Medium and Hard two clues compared, Expert three, and Master three that are hard to hold together; no level needs a chain of guesses any more, apart from the Legacy levels ([`c10adaf`](https://github.com/MaSch0212/games/commit/c10adaf2d263510493d455c18aac0529bd2ba275), [`02a4e39`](https://github.com/MaSch0212/games/commit/02a4e398bc43ed7086221f3e99541e6a67c9e73a), [`f903322`](https://github.com/MaSch0212/games/commit/f903322998df4f1b940c51f93e9294aa5f267e3b)) by @MaSch0212
- Hive: Easy levels in Endless come with counts and one simple kind of clue, Medium ones with three kinds at most; Medium may ask for the honey left, and a Hard level nearly always holds a real two-clue step; octagon and block levels ask for narrower steps and get more time ([`2286eb3`](https://github.com/MaSch0212/games/commit/2286eb3aca2cd47c53bc5a52bca5019706dc0f48), [`3d70bce`](https://github.com/MaSch0212/games/commit/3d70bce27f6907119469c093127775c5e8844dde)) by @MaSch0212
- Hive: when the easiest step left only finds cells that open nothing more (plain honey, a "?"), a tip shows a harder step that leads on instead, never harder than the level itself asks for ([`70cac5d`](https://github.com/MaSch0212/games/commit/70cac5dfff6ebd6a6a88526024a67417c83db6bc)) by @MaSch0212
- Hive: a tip is chosen by what follows it: first a cell that a single clue follows, otherwise one that makes the next harder step possible, so a tip gets you going again more often ([`a23d644`](https://github.com/MaSch0212/games/commit/a23d644512223617b51af177cd0b31815e5ae2ea)) by @MaSch0212
- Hive: when two or more caps only lead on together, one tip shows them all (up to four), each with its own clue, instead of one tip per cap that seems to lead nowhere ([`fc68f63`](https://github.com/MaSch0212/games/commit/fc68f63014ce4da38b0465208b676f445599215c)) by @MaSch0212
- Hive: on octagon boards a patch's number sits between two of its octagons rather than on the corner of the small square next to them ([`b6dd651`](https://github.com/MaSch0212/games/commit/b6dd6516ba61cc923c0151c0110d92b5707c0e1e)) by @MaSch0212
- Hive: a tip that counts the honey left keeps every cap bright, so the caps its clues do not count can be seen and counted ([`049f74f`](https://github.com/MaSch0212/games/commit/049f74fe6f097dcfe062425222fc6539c30e572c)) by @MaSch0212
- Hive: no level asks you to try a cap in your head any more ("what if this were honey"), on any difficulty (apart from the Legacy levels). Master now means three clues that are hard to hold together (three kinds of clue, or two line clues among them); Expert keeps the three-clue steps that are easier to see. Hard steps no longer come right after one another, octagon and block boards ask a little less, and the par times follow measured play ([`3fcb8ed`](https://github.com/MaSch0212/games/commit/3fcb8edf7c9538b18a953f0c4eb2f4d86b2b23a4), [`f903322`](https://github.com/MaSch0212/games/commit/f903322998df4f1b940c51f93e9294aa5f267e3b)) by @MaSch0212
- Hive: Pim keeps his surprised face for as long as a mistake's red hint is showing ([`d672cf0`](https://github.com/MaSch0212/games/commit/d672cf054f2c8b26dd4bca6bc035b28f17125718)) by @MaSch0212
- Hive: a tip charges in two minutes at most (it was three), so on long levels the next tip comes sooner ([`2d5de24`](https://github.com/MaSch0212/games/commit/2d5de241f4ca83de5e5be5172ce8e1121a281aab)) by @MaSch0212
- Hive: counting the honey left against three clues at once is asked on Master levels only, no longer on Expert ([`75cdb37`](https://github.com/MaSch0212/games/commit/75cdb37f09d8afb69b705a10a56c82fc4c658fc1)) by @MaSch0212
- Hive: a step of the strategy guide can be played again, and most techniques say that they work with every kind of clue ([`915fb3a`](https://github.com/MaSch0212/games/commit/915fb3a86afc7a70ce84291acc63be1563c7885b), [`3d70bce`](https://github.com/MaSch0212/games/commit/3d70bce27f6907119469c093127775c5e8844dde)) by @MaSch0212
- The help of every game is easier to read: on a phone it fills the screen, with a list of topics first and one card at a time; on a tablet or desktop the list stays beside the card. Hive's solving techniques are now a second tab of its help. ([`9fed9a6`](https://github.com/MaSch0212/games/commit/9fed9a687a5381e9f8f71e2a4698e386a42f5d4a)) by @MaSch0212
- Hive: before a level you are shown the solving techniques it needs and you have not seen yet, together with its new clues, and you can skip these cards (in Crates and Bubbles too). Help lists only the techniques you have met. A daily, holiday, endless or shared level that brings a lot of new things asks first whether you would rather learn them in the campaign. ([`2d65b51`](https://github.com/MaSch0212/games/commit/2d65b5192512df1281fc3871fb3872472be409db), [`f903322`](https://github.com/MaSch0212/games/commit/f903322998df4f1b940c51f93e9294aa5f267e3b)) by @MaSch0212
- Hive: a new campaign. It starts with an introduction that teaches each clue and the first solving techniques in small lessons, then mixes everything and gets harder step by step: Hard after a warm-up, Expert from about the middle, Master only near the end. Lessons are marked in the overview. It starts without results; the old campaign and your results in it are kept as Legacy levels. ([`83c925e`](https://github.com/MaSch0212/games/commit/83c925e3ca6be45344bdbd87e9588819089a0bb7), [`02a4e39`](https://github.com/MaSch0212/games/commit/02a4e398bc43ed7086221f3e99541e6a67c9e73a)) by @MaSch0212
- Hive: players who have played it before are told in What's new that its levels were made anew, that the new ones start without results and where the old ones and their results are (Legacy), and can have the tutorials they have seen shown again. ([`077aab2`](https://github.com/MaSch0212/games/commit/077aab204187626f95a19d0aae36a10514e7e8ca), [`6390981`](https://github.com/MaSch0212/games/commit/6390981a5c9326d602da13c174b837ff4a4420a0)) by @MaSch0212
- Hive: the daily challenges and holiday levels already made are made anew by the new generator, the past ones too. The old ones stay playable as Legacy levels with their results; the new levels start without results. ([`e0ad7fb`](https://github.com/MaSch0212/games/commit/e0ad7fbb854d8c56f6cc8e56fada7c5e29262c46), [`6390981`](https://github.com/MaSch0212/games/commit/6390981a5c9326d602da13c174b837ff4a4420a0)) by @MaSch0212
- Hive: a tip names the variation of its technique (as the guide's examples do) and says what to look for in exactly that case. ([`91ae225`](https://github.com/MaSch0212/games/commit/91ae225b5353fee759de0ba802e2e468becd8ae3)) by @MaSch0212
- Hive: a tip that nothing follows from says so and is not used up. ([`91ae225`](https://github.com/MaSch0212/games/commit/91ae225b5353fee759de0ba802e2e468becd8ae3)) by @MaSch0212
- For whoever runs the server: at its first start after the update it moves Hive's old daily and holiday levels to Legacy (nothing is deleted, results stay) and makes each of those days anew; for a few minutes (longer on a slow server) the list of daily challenges is short, and the holiday levels, the Christmas calendar too, come after it. ([`6390981`](https://github.com/MaSch0212/games/commit/6390981a5c9326d602da13c174b837ff4a4420a0), [`f903322`](https://github.com/MaSch0212/games/commit/f903322998df4f1b940c51f93e9294aa5f267e3b)) by @MaSch0212
- Hive: your daily streak goes on across the levels made anew: a day you won on time before still counts. ([`4eef0cc`](https://github.com/MaSch0212/games/commit/4eef0ccf802d11eddba671020770917b0b7eb1a8)) by @MaSch0212
- Hive: a new cover on the home page, with today's look: a large comb on the night sky, and Pim running along in the corner with the bees behind them ([`b10f701`](https://github.com/MaSch0212/games/commit/b10f70169688f56df5abd5b3bd2cc81538ac3865), [`b4ff71d`](https://github.com/MaSch0212/games/commit/b4ff71d5071dfdc49298e3d2b18370182faaa4cd)) by @MaSch0212
- For whoever runs the server behind a reverse proxy: have it pass the player's address in X-Forwarded-For. The server now limits how much play time one address may send, and without the header all players share that limit ([`1e6b975`](https://github.com/MaSch0212/games/commit/1e6b975a6569ea7346dd449fc26c5c773d7e4daa)) by @MaSch0212

### 🐛 Bug fixes

- Hive: a tip's clues are rimmed in violet and named by kind in its note; open numbers they count no longer glow like clues themselves ([`02ecf01`](https://github.com/MaSch0212/games/commit/02ecf01727bd3ed62bf25eda54370c3fbb3faaae)) by @MaSch0212
- Hive: a tip points at the cell that leads on (a number that settles more, or honey that completes a clue) whenever there is one, instead of the first cell it finds ([`7173d9b`](https://github.com/MaSch0212/games/commit/7173d9bb2310b064cdc16139688345a7e642c86f)) by @MaSch0212
- Hive: while a clue is highlighted, the borders between a patch's cells dim with those cells instead of staying bright when the clue counts only part of the patch ([`557df28`](https://github.com/MaSch0212/games/commit/557df288ffab5005405b39e986c1480699b8c1e2)) by @MaSch0212
- The banner that offers an update now also shows on the overviews of Bubbles and Hive, not only on the home page and in Crates ([`adedbc3`](https://github.com/MaSch0212/games/commit/adedbc3294f8d08dcc5a483abf1b0581bbb09c53)) by @MaSch0212
- Signing in on another device no longer shows a banner for every achievement you already have; only one you earn right there does ([`845736d`](https://github.com/MaSch0212/games/commit/845736d469b1f3514d6109966899b1c339abf8ea)) by @MaSch0212

## v1.9.0 (2026-12-20)

### ✨ New features

- Before an update changes the database, the server saves a copy of it next to the database file (games.db.v<schema>-<time>.bak), so an update can be undone. ([`03a8a9f`](https://github.com/MaSch0212/games/commit/03a8a9f0824c81c03bf1df740f32450c91fee585)) by @claude

### 💎 Improvements

- The box-pushing game is now called Crates and lives at /crates. Old links and bookmarks still work and lead to the same page; your progress, levels and achievements move over by themselves. ([`03a8a9f`](https://github.com/MaSch0212/games/commit/03a8a9f0824c81c03bf1df740f32450c91fee585)) by @claude

## v1.8.1 (2026-12-20)

### ✨ New features

- Hive: a help card for the honey-left sign, shown on the first level that needs it ([`d47bf72`](https://github.com/MaSch0212/games/commit/d47bf726e312042f96ed0126cecc9eb502d83a43)) by @claude
- Hive: tips on every level, not only Hard and harder; a tip charges in about 60 % of the level's par (30 seconds to 3 minutes) ([`d47bf72`](https://github.com/MaSch0212/games/commit/d47bf726e312042f96ed0126cecc9eb502d83a43)) by @claude

### 💎 Improvements

- Hive: Easy and Medium levels never need the honey-left sign or two clues that only partly overlap, and the campaign levels that did were made anew ([`d47bf72`](https://github.com/MaSch0212/games/commit/d47bf726e312042f96ed0126cecc9eb502d83a43), [`e2afbe0`](https://github.com/MaSch0212/games/commit/e2afbe0c34a29b45d23adbe9f15f091359dceaf6)) by @claude
- Hive: the early campaign levels are made by the newest generator, without big fields of 0s; with the change above, 179 levels are new (their stars and best times start over) ([`e2afbe0`](https://github.com/MaSch0212/games/commit/e2afbe0c34a29b45d23adbe9f15f091359dceaf6)) by @claude
- Hive: three stars allow at least one mistake on every level and more on hard and big ones (no mistake at all earns the Flawless badge); two stars allow twice as many ([`3192ccb`](https://github.com/MaSch0212/games/commit/3192ccb9ccc88ac6cd8cd5d53413cfe680c1b393)) by @claude

## v1.8.0 (2026-12-20)

### ✨ New features

- Hive, a new honeycomb logic puzzle (Beta): uncover the comb by its clues, a campaign of 710 levels, most of them Medium and Hard, on combs of hexagons, octagons and blocks, daily challenges, holiday levels, Endless and a workshop, with a timer, pause and help for every clue ([`022aa2f`](https://github.com/MaSch0212/games/commit/022aa2f82c5b8e67307aadafab72ba838cde4cce), [`925dbe2`](https://github.com/MaSch0212/games/commit/925dbe20764600584226b0e013bb025b6192d48f), [`6a41e1a`](https://github.com/MaSch0212/games/commit/6a41e1a92bd363335670fcbff44ce93af48eb640)) by @MaSch0212
- The settings have a Controls section: choose the hand you play with, and every game puts its most used buttons on that side ([`a592837`](https://github.com/MaSch0212/games/commit/a592837087bff444f79d1fdcfa4a070ec7f9c1b9)) by @MaSch0212
- Bubbles: a won level can be opened as a copy in the editor ([`f4c1caa`](https://github.com/MaSch0212/games/commit/f4c1caaddd64d1f14eb027c14bb4637e004c5606)) by @MaSch0212
- What's new announces Hive, the new game ([`5fee644`](https://github.com/MaSch0212/games/commit/5fee64457bad41b152c90aa90d4d94eb6ca58e0c)) by @MaSch0212

### 💎 Improvements

- The Bubbles level editor's Clear asks for a second press, like Restart, instead of a browser dialog ([`6ccbd4e`](https://github.com/MaSch0212/games/commit/6ccbd4e777d60b0c5011a4940c7aaadb168dbfd2)) by @MaSch0212
- The level editors show the holiday background too: snow at Christmas, as behind the game board ([`ee25d2d`](https://github.com/MaSch0212/games/commit/ee25d2db05bef5bed014b11c72d6a0c4028f6b66)) by @MaSch0212
- Help sits in the top right corner of every game's level, and the leaderboard and Edit a copy beside it fold into a More menu (⋯) on narrow screens ([`f4c1caa`](https://github.com/MaSch0212/games/commit/f4c1caaddd64d1f14eb027c14bb4637e004c5606)) by @MaSch0212
- Leaderboard: one tab per game; Bubbles' Levels, Zen and Rush boards are a switch below its tab, and the tabs show only icons when their names do not fit ([`599de50`](https://github.com/MaSch0212/games/commit/599de50fc51560a02e9e3efa0d4862414513ecf1)) by @MaSch0212
- Home page on phones: the games are a compact list with a small square picture each, so all of them show at once ([`473a9d0`](https://github.com/MaSch0212/games/commit/473a9d0db37b8253547242abf782e0ad9d634571)) by @MaSch0212
- Phones: Sokoban on its side gives the board more room, the editors' name and check fit, and the back link keeps its name wherever it fits ([`771d883`](https://github.com/MaSch0212/games/commit/771d883979e13cd44fbc3512b2dac4fb1abf70ff)) by @MaSch0212
- Phones and tablets: tutorials beside their pictures on a phone on its side, no help card cut off on narrow phones, left-handed buttons in their column, editor buttons that fit at 320 px, larger tap targets in the headers and the workshop ([`5153178`](https://github.com/MaSch0212/games/commit/51531782087db9afc1a6ffd1af4eb5e67134f866)) by @MaSch0212
- Bubbles on touch screens: a finger that slips a little as it lifts no longer turns the shot; it goes where it was aimed ([`33bac94`](https://github.com/MaSch0212/games/commit/33bac949c2cc36f33f24610bf5c16236121ba4d1)) by @MaSch0212

## v1.7.0 (2026-12-19)

### ✨ New features

- New game: Bubbles, a bubble shooter with 25 levels from Easy to Master. Aim with a line that shows every bounce, swap the next bubble for free, and earn stars by finishing in few shots ([`e4a5610`](https://github.com/MaSch0212/games/commit/e4a5610d0aec3d0f27e22dbeb68c43aac6671cac), [`a762a5a`](https://github.com/MaSch0212/games/commit/a762a5a8f7e9e54f61cc09edf1e1cafdb3ecc5aa)) by @MaSch0212
- Bubbles: three new modes. Endless makes new levels of the difficulty you pick, Zen is a board that never ends and counts your points, and Rush slides the board towards the cannon, faster and faster, and counts how long you last. The board is now 11 bubbles wide with 11 rows in view, and the 25 levels are new ([`a762a5a`](https://github.com/MaSch0212/games/commit/a762a5a8f7e9e54f61cc09edf1e1cafdb3ecc5aa)) by @MaSch0212
- Leaderboards for Bubbles Zen (all your points) and Rush (your longest run). Scores are kept per day, and wait on your device until you sign in ([`e032480`](https://github.com/MaSch0212/games/commit/e03248075e6de6ae99ebdb27a58b886ec8268a8d)) by @MaSch0212
- A help button in the title bar of the level menu shows the tutorial for every feature you have met so far ([`405faf4`](https://github.com/MaSch0212/games/commit/405faf48c348c429a6ce21fea86dbedf1854abcb)) by @MaSch0212
- Once every level is solved, Next up offers the first level still missing 3 stars, then Flawless, then Optimal, with its result so far; it disappears when everything is earned ([`8cae56b`](https://github.com/MaSch0212/games/commit/8cae56b0b1412c69921c061065a1f71338f042ac)) by @MaSch0212
- Endless: "New level" picks a random difficulty from a range you set with a slider (Easy to Master by default), a room size that suits it (small for easy levels, up to large for hard ones) and a random mix of features; "Play custom" makes a level with your own settings, and choosing no features now means none; "New level" after a custom level makes another like it ([`ca2b83e`](https://github.com/MaSch0212/games/commit/ca2b83e04f13c281546d1bfa9224a174c8c7de4c), [`9131303`](https://github.com/MaSch0212/games/commit/9131303ffc1740d326ffca65e806ba8cd984deb1)) by @MaSch0212
- Sound and music: both games and the menus now have sound effects and calm background music. Mute either or set its volume in the settings (effects start at 50 %, music at 25 %). ([`e258472`](https://github.com/MaSch0212/games/commit/e2584726b9b5a1bf656e497a0a35d402a86b78c0)) by @MaSch0212
- Bubbles: six new chapters: ice, glass bubbles, paint buckets, keys and locks, fireflies to free, and power-ups (dropped bubbles fill a power meter for a blast shot, a fireball or a rainbow shot) ([`7c35f67`](https://github.com/MaSch0212/games/commit/7c35f67f0409a4f5eafd34ca4ea1a0d0d2790895), [`6ee1e85`](https://github.com/MaSch0212/games/commit/6ee1e85091880ea12023b30d67e756601563b304)) by @MaSch0212
- Bubbles: a level that can no longer be won says so as soon as that is proved, not only in the last few shots, with Undo and Restart right beside the note ([`03a7125`](https://github.com/MaSch0212/games/commit/03a7125989cc64f6f11df2050931f909cd18cb6a)) by @MaSch0212
- Games still in beta say so the first time you open them: their levels may change and progress and scores may be reset ([`d41b40c`](https://github.com/MaSch0212/games/commit/d41b40c7ca17138a8cb8f0f8648c02c62bd8b492)) by @MaSch0212
- Bubbles has a Workshop: build your own levels with every special bubble, play them, and share them with all players. ([`42dce5c`](https://github.com/MaSch0212/games/commit/42dce5c1a1bb580fd0b0d474fb80d0e22597dbf6)) by @MaSch0212
- Bubbles has Workshop achievements: build levels that can be cleared, share them, have other players win them, and win levels other players shared. ([`ad25da4`](https://github.com/MaSch0212/games/commit/ad25da407c95262d5df766f379e9145a66cc75df)) by @MaSch0212
- Bubbles Endless: Easy and Medium levels with ice, blasts or glass sometimes come heavy, with many of them: blast chains, big ice clusters, panes of glass ([`1d7b341`](https://github.com/MaSch0212/games/commit/1d7b3412f7402b6f10c88e40b7031505afcdfb7d)) by @MaSch0212
- Bubbles: a new campaign of 2130 levels: a chapter of 15 for every special, the fireflies and the power meter, each starting with three hand-built tutorial levels, then 75 waves of mixed levels that get harder further down, with up to three specials, heavy levels and tall boards. Finishing all of them is worth as many points as finishing every Sokoban level. Bubbles is in Beta: progress in the old campaign starts over. ([`28e4c87`](https://github.com/MaSch0212/games/commit/28e4c87730216cf8577917bfd2a74cadcf681b8e)) by @MaSch0212
- What's new: after an update, a dialog tells what is new, starting with the new game Bubbles. Several updates add up in one dialog; a first visit shows none. Each announcement is dated by the day its version first started on the server. The home page links to the full release notes, with the version the server runs, and to the code on GitHub. The server now remembers when each version first started (a new table, added by itself at the start). ([`55810ee`](https://github.com/MaSch0212/games/commit/55810ee3c1d834a06c64f629f96462c85ebb638f), [`40c44af`](https://github.com/MaSch0212/games/commit/40c44aff69d1cfc713cc27666450bbea0fb84425)) by @MaSch0212

### 💎 Improvements

- The tutorial shows one card at a time, with bookmarks to jump to each topic and Back / Next to turn the cards, instead of one long page ([`3fd6705`](https://github.com/MaSch0212/games/commit/3fd67057ac6e323e466ec7c51c36293c11402fd4)) by @MaSch0212
- The tutorial shows each rule of a feature on its own card, played on a little board with one short line, what does not work included; it keeps one height, has a close button when opened through Help, and shows the controls last, with both switches ([`28fede5`](https://github.com/MaSch0212/games/commit/28fede5ad3629baa1068ba9d50b34ec0201dab51), [`aaad4d5`](https://github.com/MaSch0212/games/commit/aaad4d5e22cd4e70d20f5278fe09e1f40ce78b28)) by @MaSch0212
- Level overview: Next up comes before the season's levels; with a filter on, only the levels show, the filter stays in the address, and Next on the win screen opens the next level that still passes it ([`cfb350a`](https://github.com/MaSch0212/games/commit/cfb350a119891b01b23b584b4acb636cd83834f8)) by @MaSch0212
- The character has a name: Pim. The wardrobe in the settings is Pim's, for every game, and a holiday win in Bubbles puts the outfit there too. ([`597bfe4`](https://github.com/MaSch0212/games/commit/597bfe40f88b7d9663d6118acd213d8b95571ac9)) by @MaSch0212
- Bubbles results are synced with your account and Bubbles has its own leaderboard, which counts towards the overall one. Sokoban levels now earn more points (12 per difficulty step, 6 per star, 12 per badge), so a Sokoban level is worth three times a Bubbles level. ([`c13df39`](https://github.com/MaSch0212/games/commit/c13df3976aada9b0cbc5ae9da30774a0f7f68a4e)) by @MaSch0212
- Bubbles: the board takes the whole width on phones, and more of the height on small ones ([`337377c`](https://github.com/MaSch0212/games/commit/337377c5a5d379b3a766c6f165ffa7f6bf26e440)) by @MaSch0212
- On iPhones the sounds and music now stay silent while the phone is muted, and your own music keeps playing ([`337377c`](https://github.com/MaSch0212/games/commit/337377c5a5d379b3a766c6f165ffa7f6bf26e440)) by @MaSch0212
- Sound and music start off: the first time you open the app (after the question about signing in) you choose what to turn on ([`e6e7364`](https://github.com/MaSch0212/games/commit/e6e73648118749aee2f57e8507cf0626cd348370)) by @MaSch0212
- Bubbles: moving your finger below the cannon to call a shot off now hides the aim line, so you see it is called off ([`937466d`](https://github.com/MaSch0212/games/commit/937466dffd69b27c9debd3cb0021567e8ce54222)) by @MaSch0212
- Bubbles has a new cover on the home page, drawn with the game itself ([`b116520`](https://github.com/MaSch0212/games/commit/b116520721dc3eafef4c84b9cb3f47b087f573d4)) by @MaSch0212
- Bubbles: Rush moved into the Challenges tab, so the tabs fit on phones; the tabs are now Levels, Challenges, Zen, Endless and Workshop. ([`5a3b2ea`](https://github.com/MaSch0212/games/commit/5a3b2eaed966325e9d52f2ebf5ad00d14d1123b1)) by @MaSch0212
- Bubbles level editor: on touch screens a short tutorial shows how to place bubbles (one finger) and scroll (two fingers); Help next to Save shows it again. ([`beeff61`](https://github.com/MaSch0212/games/commit/beeff61d037d904d78694ac59c0041fe7c54fe6a)) by @MaSch0212
- Bubbles: Endless and the daily levels use each special bubble in amounts that suit it: blasts in chains, ice and glass in clusters and panes, clouds never side by side ([`e5e19bf`](https://github.com/MaSch0212/games/commit/e5e19bf6a42e453c86117351ff47a60c60c72673)) by @MaSch0212
- Bubbles: in Endless and the daily levels, special bubbles of different kinds rarely pile up in one spot (a cloud never sits beside a blast or a key), and a level asking for one or two of a rare special rarely gets an extra one ([`25370f1`](https://github.com/MaSch0212/games/commit/25370f14accd1e12d535157fe7df1ba182541e7a)) by @MaSch0212
- The app has a new icon: Pim, the character of every game. The tab shows it too. ([`5208c55`](https://github.com/MaSch0212/games/commit/5208c55a9470c57da966319b829f0883e5f8b342), [`3838f0a`](https://github.com/MaSch0212/games/commit/3838f0adcccad502a8c2606b815702182725a5c6)) by @MaSch0212
- Bubbles: the level editor starts with an empty field instead of three rows of bubbles. ([`cc7cb4b`](https://github.com/MaSch0212/games/commit/cc7cb4b3cd3c3e99730014273849fd73103813b9)) by @MaSch0212

### ⚡ Performance

- The level overview draws only the levels near the screen, so it scrolls smoothly on older phones ([`bf31b5a`](https://github.com/MaSch0212/games/commit/bf31b5a5bf849d8808982723afceb9b3aec92de5)) by @MaSch0212
- Sokoban uses less battery while you play: the glowing tip button no longer redraws the screen up to 120 times a second, the boxes are drawn from ready pictures, and the red glow round a stuck level is drawn once ([`9b9bc44`](https://github.com/MaSch0212/games/commit/9b9bc441adee168268ee340b3749f4512daba099)) by @MaSch0212
- The holiday background uses less battery: it moves at 24 frames a second and, while you play, in the same frames as the board ([`7b882f8`](https://github.com/MaSch0212/games/commit/7b882f82559aa29a018fb5af20692b1d4742d9d9)) by @MaSch0212
- Bubbles uses less battery while you play: the glowing power-up button moves in step with the board instead of redrawing the screen up to 120 times a second ([`5071cf6`](https://github.com/MaSch0212/games/commit/5071cf695b575de6dfac2feada741d39f3e358f0)) by @MaSch0212
- Opening a game's level list no longer stutters: the list draws only a few rows to measure itself instead of every level at once (Bubbles now has 2130). ([`a0ccb73`](https://github.com/MaSch0212/games/commit/a0ccb73b83e5e6275492d465584bbf61d16cc1df)) by @MaSch0212

### 🐛 Bug fixes

- Back on the leaderboard and achievements pages now returns to the page they were opened from, also from the settings and from an achievement notice. ([`8860561`](https://github.com/MaSch0212/games/commit/886056171d8b831aecd6d5d7d94f12edb700c3cb)) by @MaSch0212
- On phones the Beta tag next to a game's name no longer covers the help button. ([`5b07f9d`](https://github.com/MaSch0212/games/commit/5b07f9de09e8d34632ad596c83e6bff2753b208b)) by @MaSch0212
- Levels built by players (your own in the editor and shared ones) no longer count towards achievements in Sokoban and Bubbles, except the Workshop's own achievements. ([`dfa98cb`](https://github.com/MaSch0212/games/commit/dfa98cbd95348813d5c3785c81fbdf253f1b254c)) by @MaSch0212
- Bubbles daily challenges on phones: every day's bubble stays on the string, also when a won day's result takes two lines. ([`d42a06c`](https://github.com/MaSch0212/games/commit/d42a06c08993ba3934959e98515472590d6d6156)) by @MaSch0212
- Bubbles: a shot called off by sliding the finger below the cannon now leaves no aim line behind, and the cannon points straight up again. ([`a5d701c`](https://github.com/MaSch0212/games/commit/a5d701c74e422bed6bbc44325922c945ba7e06c8)) by @MaSch0212

## v1.6.0 (2026-12-16)

### ✨ New features

- Sokoban: the play screen has a new layout. The level's name, difficulty and goal are now the page's title, with your moves and best in one pill right above the board; tips and the stuck warning get a line of their own that keeps its height, so while you play nothing jumps and the board never moves or changes size. Below the board, the buttons sit in two groups with each label under its icon: Help, Tip and Pull on one side, Undo and Restart on the other. Pull only shows on levels with a magnet, and the Next button is gone (the win dialog still offers the next level). With the arrow buttons on, the groups stack beside them so everything fits in a single row. A new left-handed setting under Controls mirrors all of it. ([`be057da`](https://github.com/MaSch0212/games/commit/be057daf4e7d7eef26d2134de26b9a8155ae112b), [`5a981f8`](https://github.com/MaSch0212/games/commit/5a981f8af33e2a7db2f425c9838200dbe7529c67), [`a7d81b5`](https://github.com/MaSch0212/games/commit/a7d81b599662e625eada1f50c1c1391577793579), [`c46acda`](https://github.com/MaSch0212/games/commit/c46acda9ea1ab7acacc2ec38b45b8ce030db1e4d)) by @claude

### 💎 Improvements

- Sokoban: the level editor now looks like the play screen. The level's name is the title (tap it to rename), with the difficulty and the moves of its best solution under it and Save at the top right; width and height are one pill under it. Below the board, the buttons are in two groups with each label under its icon, mirrored by the left-handed setting; when watching the best solution, its buttons and the move count sit there too. ([`4002a8b`](https://github.com/MaSch0212/games/commit/4002a8b8be4b88aee23143ebef78f1d69c7ed5ad)) by @claude

## v1.5.0 (2026-12-16)

### 💎 Improvements

- Sokoban: on the holiday boards the stars of a solved level now glow gold for Flawless and shine like diamonds for Optimal, and the daily rooms show the Flawless and Optimal badges next to the stars, on phones too, with the on-time check in the corner of the room. ([`d5d4a29`](https://github.com/MaSch0212/games/commit/d5d4a29926c0a0956f2975176dcfa94f562d9f0b), [`a253d93`](https://github.com/MaSch0212/games/commit/a253d934ef0a5e13e258137de4073889463c6c4c), [`4a3528b`](https://github.com/MaSch0212/games/commit/4a3528ba48a0c8deeae5f61441b4b8c36a94a031), [`9f7c557`](https://github.com/MaSch0212/games/commit/9f7c557ab4836a69f5b4e6e30c33b748011915ec), [`71181b3`](https://github.com/MaSch0212/games/commit/71181b303a65af264897aa4c49b5e7ef630c1514)) by @claude
- Sokoban: today's daily card is tidier on phones (smaller picture, Play next to the difficulty and stars), the week picker is shorter (no more "this week", and a short date on phones), and the week's theme shows as its tiles instead of words. ([`41c3df3`](https://github.com/MaSch0212/games/commit/41c3df36da5d85e442808f700e639e3b3c566fe4), [`e0c76d4`](https://github.com/MaSch0212/games/commit/e0c76d4d237636da45d100f7522685913470ee9c), [`f51f9e0`](https://github.com/MaSch0212/games/commit/f51f9e058a34548df7afe2c6adbb007c57addec1)) by @claude

## v1.4.0 (2026-12-16)

### ✨ New features

- Achievements: bronze, silver and gold medals for Sokoban and over all games, with an overview at /achievements and a toast when one is earned. Signed-in players keep them on all devices and see how many players hold each one ([#1](https://github.com/MaSch0212/games/pull/1)) by @MaSch0212
- Holidays: the app dresses up for Christmas, New Year, Carnival, Valentine's Day, April Fools' Day, Easter and Halloween (snow, fireworks, eggs, bats and more), and the Sokoban player wears a matching outfit. New Year, Carnival, Easter and Halloween last two weeks. Only the looks change; switch it off in the settings ([#3](https://github.com/MaSch0212/games/pull/3)) by @MaSch0212
- Sokoban: an Easter egg hunt through the campaign, and a look back at your year around New Year ([#3](https://github.com/MaSch0212/games/pull/3)) by @MaSch0212
- Sokoban: win a level on a holiday to keep its outfit in your wardrobe and wear it any day (settings) ([#3](https://github.com/MaSch0212/games/pull/3)) by @MaSch0212
- Sokoban: daily challenges, a new Hard or Expert level every day for everyone, with a weekly theme, each week shown as a floor plan of seven rooms, streaks, a reminder until today's level is solved, and how other players solved it. Earlier days stay playable; a level solved on its day counts as on time ([#2](https://github.com/MaSch0212/games/pull/2)) by @MaSch0212
- Leaderboard: daily challenges count for the Sokoban score at half the points of a campaign level, also when solved later ([#2](https://github.com/MaSch0212/games/pull/2)) by @MaSch0212
- Leaderboard: holiday levels count like campaign levels ([#3](https://github.com/MaSch0212/games/pull/3)) by @MaSch0212
- Sokoban: levels for every holiday, the same for everyone, a quarter each Medium, Hard, Expert and Master: an Advent calendar with a door a day at Christmas that builds up to Master, 24 levels on a board of their own for New Year, Carnival, Easter and Halloween, 4 for Valentine's Day and April Fools' Day. On top of the Levels tab while the holiday is on, and on the new Challenges tab (Daily | Holidays, which takes the place of the Daily tab), where every earlier holiday stays playable ([#3](https://github.com/MaSch0212/games/pull/3)) by @MaSch0212
- Server: generates the holiday levels in the background from a month before each holiday, without a time limit (a few minutes per holiday), and serves them from their day (GET /api/holidays) ([#3](https://github.com/MaSch0212/games/pull/3)) by @MaSch0212

### 💎 Improvements

- Server: generates the daily challenges in the background (seconds to a minute of one CPU core per day); nothing to set up. The image now includes Node, which runs the generator: it is about 50 MB larger to download ([#2](https://github.com/MaSch0212/games/pull/2)) by @MaSch0212

## v1.3.0 (2026-12-15)

### ✨ New features

- Laser beams now pass through open doors (shut doors still stop them) and bend on deflectors. A door that shuts on a box or on you lifts it up: you can step down, a lifted box stays put until the door opens again (no pulling it out with a magnet). When a move is refused because a beam would hit you, the beam flashes up to where it would have hit. ([`b88ff0e`](https://github.com/MaSch0212/games/commit/b88ff0ec2a68f671791b95dfb403c9b0c0f080e1), [`51bd370`](https://github.com/MaSch0212/games/commit/51bd370418c3972ed4aa5f8964cca1025ad5c901)) by @claude
- Three new Sokoban levels built around the new laser rules: an inverted door that switches a beam off (Door tricks), a beam bent by a deflector (Deflectors) and a beam that shines through an open door (Finale). ([`f4ed2f6`](https://github.com/MaSch0212/games/commit/f4ed2f6f35578b2b3aa883938d7c8a31aeb995be)) by @claude

### 💎 Improvements

- Conveyor belts keep running: a box (or you) waiting on a belt moves on as soon as the way is free, and on a curve you can step off to both outer sides; only back toward where the belt comes from stays closed. Belt curves look seamless, and five belt levels that no longer worked were replaced with new ones of the same difficulty. ([`879268a`](https://github.com/MaSch0212/games/commit/879268aa42fc50bd30cbab80e3bd802cb28de3e7)) by @claude

## v1.2.0 (2026-12-14)

### ✨ New features

- A light mode: the app follows the device's light or dark setting, and the settings let you pick Light or Dark instead. In Sokoban the rooms get a light floor and walls to match ([`ea67677`](https://github.com/MaSch0212/games/commit/ea6767729b548158182b226190aa00ac76d50e75), [`d7ab0d4`](https://github.com/MaSch0212/games/commit/d7ab0d497bd4e3f863a2996086f3748d78ada5b9)) by @claude

### 🐛 Bug fixes

- Sokoban: dialogs on the level overview now also cover the tabs at the top ([`ea67677`](https://github.com/MaSch0212/games/commit/ea6767729b548158182b226190aa00ac76d50e75)) by @claude
- Sokoban: the shadow under the room is no longer cut off at its edges ([`d7ab0d4`](https://github.com/MaSch0212/games/commit/d7ab0d497bd4e3f863a2996086f3748d78ada5b9)) by @claude

## v1.1.0 (2026-12-14)

### 💎 Improvements

- Sokoban: ramps are now one-way gates, barriers with pinball flippers that swing open as you or a box pass through and rattle when you push against them. They work as the ramps did: in at the back of the arrow, out at its tip ([`bf1e418`](https://github.com/MaSch0212/games/commit/bf1e418474875385dde9f5f7ec744d2ef479aa6f), [`afb27cd`](https://github.com/MaSch0212/games/commit/afb27cdd0bd18f6896e564f2e635797a62739b00)) by @claude
- Sokoban: going back from a level, the editor, the leaderboard or the settings to the overview returns to where it was scrolled, instead of the top ([`4e1b476`](https://github.com/MaSch0212/games/commit/4e1b4764d8595c647c0c5a097d57b769ee7497d7)) by @claude
- Sokoban: the win dialog has a button back to where the level was opened from (its tab of the overview, or the level editor) ([`b4314ef`](https://github.com/MaSch0212/games/commit/b4314ef69fc9792429779c4010b0950939590048)) by @claude
- Sokoban: the top of the level overview (header, tabs and filter) stays in view while the list scrolls ([`298c59c`](https://github.com/MaSch0212/games/commit/298c59c6562f9b6bb6c65bff9e761a4719c91dcb)) by @claude

### 🐛 Bug fixes

- Sokoban: a box pulled with a magnet can no longer leave a one-way gate backwards or sideways ([`094bf73`](https://github.com/MaSch0212/games/commit/094bf735d005086ce8d19ee6f43c7b823a8befc8)) by @claude

## v1.0.1 (2026-12-14)

### 🐛 Bug fixes

- Sokoban: levels solved before 1.0.0 with the Flawless badge and in the best possible number of moves now get the Optimal badge too. The server adds it to accounts when it starts, and the app adds it once on each device, so players without an account get it too ([`6346283`](https://github.com/MaSch0212/games/commit/6346283a5419f5995411ac65902aa149f779d684), [`00d5efb`](https://github.com/MaSch0212/games/commit/00d5efb8a9a5baf3287780cc1fb4fa84731f984e)) by @claude

## v1.0.0 (2026-12-14)

### ✨ New features

- Sokoban: a blue Optimal badge for solving a level in the best possible number of moves without undo or a tip, stacked on top of the Flawless badge. It is worth 10 leaderboard points like Flawless ([`1137e89`](https://github.com/MaSch0212/games/commit/1137e89147e2b19d1355aed66bb34b09eea4c8aa), [`c65c390`](https://github.com/MaSch0212/games/commit/c65c3900d56a766b28e28d37e02ec465ef3e4014), [`b36551b`](https://github.com/MaSch0212/games/commit/b36551bd7aaaf469d754a5cf65b17649d1215d65)) by @claude
- Version 1.0: Sokoban with its full campaign, endless levels, the level workshop, accounts with synced progress and the leaderboard is the first stable release ([`6d93928`](https://github.com/MaSch0212/games/commit/6d939285024bd700203e941106870a30a4dbb0e5)) by @claude
- The language can be chosen in the settings (device language, English or Deutsch). The settings page is now always there, also on servers without signing in ([`d10f24f`](https://github.com/MaSch0212/games/commit/d10f24f9b383f45d263b1b89e176681810fea4f8)) by @claude

### 💎 Improvements

- Sokoban: the level filter is now one row to pick from: All, Not 3 stars, Not Flawless or Not Optimal, shown as icons with the chosen filter's name ([`b36551b`](https://github.com/MaSch0212/games/commit/b36551bd7aaaf469d754a5cf65b17649d1215d65)) by @claude

### 🐛 Bug fixes

- Sokoban: the editor no longer shows the best solution of a level made from another one (a copy of a campaign, endless or shared level, or a copy of such a copy), however it is changed: it gave away the solution of the original. Only levels started from an empty room show it ([`1137e89`](https://github.com/MaSch0212/games/commit/1137e89147e2b19d1355aed66bb34b09eea4c8aa)) by @claude

## v0.5.0 (2026-12-14)

### 💎 Improvements

- Sokoban: the levels of the former AI lab are now mixed into the Finale instead of coming at the very end, so the Finale alternates between the newer tiles and the older ones ([`6a501a1`](https://github.com/MaSch0212/games/commit/6a501a1cc0e0a2bd4c9a9235d0930ec1bbcc4784)) by @claude

### 🐛 Bug fixes

- Sokoban: nine campaign levels that repeated another one (one was the same level rotated, others the same room with the boxes moved a little) are replaced by new levels: three in Sticky targets, four in Ice, one in Arrows and one in the Finale. Stars and points earned on the replaced levels no longer count; the new levels start unsolved ([`6a501a1`](https://github.com/MaSch0212/games/commit/6a501a1cc0e0a2bd4c9a9235d0930ec1bbcc4784)) by @claude

## v0.4.0 (2026-12-14)

### ✨ New features

- Sokoban: the 126 levels of the AI lab are now part of the campaign, at its end; your stars and badges on them carry over. The AI lab tab is gone ([`85b2940`](https://github.com/MaSch0212/games/commit/85b2940ebb89fa9be161378efb6a50f4754bd2a9)) by @claude

### 💎 Improvements

- Sokoban: no more alpha notice on the overview ([`85b2940`](https://github.com/MaSch0212/games/commit/85b2940ebb89fa9be161378efb6a50f4754bd2a9)) by @claude
- The back link at the top of each page is now a proper button ([`85b2940`](https://github.com/MaSch0212/games/commit/85b2940ebb89fa9be161378efb6a50f4754bd2a9)) by @claude
- The notice about a new version is easier to spot: a glowing banner with an Update now button ([`775a6cb`](https://github.com/MaSch0212/games/commit/775a6cb0d600c75b6fe178133ee6cf6787cfb979)) by @claude

### 🐛 Bug fixes

- The leaderboard and the settings lead back to the page they were opened from (such as Sokoban), not always to the games list ([`85b2940`](https://github.com/MaSch0212/games/commit/85b2940ebb89fa9be161378efb6a50f4754bd2a9)) by @claude

## v0.3.0 (2026-12-14)

### ✨ New features

- Leaderboard per game and over all games: players who choose a username are ranked by score, with their stars, badges and solved levels. Signed-in players are asked once for a username (or can decline); it can be changed in the settings. Real names are never shown. ([`9435635`](https://github.com/MaSch0212/games/commit/9435635645d1f65d28d9fc4f3204b5aa56e1d447)) by @claude

## v0.2.2 (2026-12-11)

### Patch changes

- Sokoban: the board uses much less power on phones. It draws at most 60 frames a second, fewer while nothing moves, and at most at twice the screen resolution.
- Sokoban: a tip no longer blinks out while you walk along it.
- Sokoban: in Chrome, Edge, Firefox and on Android phones the board takes a fifth to a third less work to draw; glowing tiles look the same.

## v0.2.1 (2026-12-11)

### Patch changes

- Signing in with Google, Microsoft, GitHub or Apple works again: the buttons only flashed and went back to the start page.

## v0.2.0 (2026-12-11)

### Minor changes

- Levels added to the middle of the campaign no longer lock levels you already reached: a level can be played once the level before it is completed
- New tile: fences. You can climb over them, boxes cannot. Available in endless mode (Customize)
- A new campaign chapter of 12 fence levels after the Doors chapter
- New tile: sticky targets. A box pushed onto one is glued there for good. A new campaign chapter of 12 levels after Fences, and available in endless mode
- New tile: lasers. You cannot step into a beam; boxes block it. A new campaign chapter of 12 levels after Sticky targets. Fences, sticky targets and lasers now also turn up in endless mode's random mix
- The Finale has 8 new levels that pair fences, sticky targets and lasers with the older tiles, and 30 new generated levels with them are mixed in among the levels after the Finale
- Two new door types: inverted doors (open only while nothing holds their plates) and all-plate doors (open only while every plate of their colour is held). A new campaign chapter, Door tricks, with 12 levels after Lasers; 6 new Finale levels and 20 new generated levels use them, and both can be chosen in endless mode
- New tile: paint. A box pushed onto a paint splash takes its colour. New chapter Paint with 12 levels, 6 paint levels in the Finale and 11 new generated levels; endless mode can generate paint levels
- New tiles: keys and locks. Walk onto a key to pick it up; a lock opens for good when you walk into it carrying a key. New chapter Keys and locks with 12 levels, 6 key levels in the Finale and 10 new generated levels; endless mode can generate key levels
- New tile: exits. On a level with an exit, getting every box home is not enough: you then have to walk onto the exit. A new campaign chapter of 12 levels after Keys and locks, 6 new Finale levels and 12 new generated levels among the levels after the Finale; exits also turn up in endless mode
- Sign in with Google, Microsoft, Apple or GitHub to sync your progress across devices. It is optional: the app asks once, and you can sign in, link more accounts, sign out or delete your account in the new settings. Whoever runs the server turns each provider on with environment variables (see the README); without any, nothing changes.
- Sokoban: tips. The light-bulb button (or T) shows the way to the next important move of a level: on Hard levels and above, a few per attempt depending on the length of the level. A level solved with a tip gets silver stars and a light bulb until it is solved without one.
- New tile: conveyor belts. Whatever ends a move on a belt, you or a box, is carried along until it leaves the belt; standing on a belt, you can step off sideways but not back against it. A new campaign chapter of 12 levels after Exits, 6 new Finale levels and 14 new generated levels among the levels after the Finale; belts also turn up in endless mode
- Sokoban on touch screens: swipe and hold to keep walking, Restart takes two taps so it never happens by accident, and the arrow buttons are hidden unless you switch them on. The first level you play on a device explains its controls (also under Help, where the arrow-button switch lives).
- Sokoban looks and feels livelier: 3D walls and crates, a character that squashes, blinks and looks where it walks, dust and sparkles when you push boxes home, a bump when you walk into a wall, levels that drop in tile by tile, full-screen confetti and livelier menus
- Sokoban: every tile redrawn with depth and light (holes, plates, doors, teleporters, locks, keys, belts, ice and more), the character looks shocked when you get stuck, and the home page shows cover art
- Sokoban: the player now reacts to the tiles: it bounces off deflectors, hops fences, surfs on ice, wobbles on belts and cheers at keys and locks, while the tiles twang, swing and sparkle back. Belts curve round corners and have end rollers, ice, holes and fences join up with their neighbours, and crumbling floor looks like cracked floor.
- New tile: deflectors. Whatever enters a deflector, you or a box, is turned 90° and moves on until something blocks the way. A new campaign chapter of 12 levels after Conveyor belts, 6 new Finale levels and 12 new generated levels among the levels after the Finale; deflectors also turn up in endless mode
- New tile: box teleporters. A box pushed onto one appears on the other pad of the pair, unless a box already stands there; you walk over the pads like floor. A new campaign chapter of 12 levels after Deflectors, 6 new Finale levels and 12 new generated levels among the levels after the Finale; box teleporters also turn up in endless mode
- New tile: crumbling floor. It holds you once: as soon as you step off it, it falls away and leaves a hole, which a box can fill. A new chapter of 12 levels introduces it, 6 new finale levels combine it with other tiles, 12 new generated levels use it, and it turns up in endless mode.
- Sokoban: a level editor. Build your own levels in the new Workshop tab with every tile of the game, check them (the editor shows whether a level can be solved, its difficulty and its best solution, move by move) and play them (also without a solution, to try things out). Levels you solved, campaign levels included, open in the editor as a copy (the pencil at the top of the game). Signed in, your levels sync to all your devices and can be shared with all players; a shared level can no longer be changed. Levels with newer tiles can now be rated too.
- New tile: latching switches. A plate with a padlock: once you or a box have stood on it, it stays pressed for good, and its doors behave as if the plate were held. A new chapter of 12 levels introduces them, 6 new finale levels combine them with other tiles, 12 new generated levels use them, and they turn up in endless mode.
- Sokoban level editor: Generate fills the room set in the editor with a new level, with the difficulty and features you choose
- New tile: magnets. Pick one up, and you can pull a box once: turn on Pull (or hold Shift, or press P) and step away from the box, and it follows you one cell. A new chapter of 12 levels introduces them, 6 new finale levels combine them with other tiles, 12 new generated levels use them, and they turn up in endless mode.

### Patch changes

- The container no longer needs the permissions of the data folder set up: it runs as root.
- Sokoban on phones: swipe anywhere on the screen, not just on the board, and each swipe moves exactly one step, so a long swipe no longer walks too far. The arrow buttons sit further from Restart.
- Endless mode and generated levels only keep a tile type when the solution needs it: one that merely saves you a few steps of walking (a belt, teleporter or ice as a shortcut) no longer counts
- Sokoban: arrows are now one-way ramps and fences are steps, doors slide down into the floor, all-plate doors light a dot per plate held, undo rewinds like a video tape, boxes in holes show their coloured lid, glued boxes show the glue, laser emitters glow and pulse with their beam, belts flow smoothly round curves and show where belts merge, and the ice glint sweeps the whole sheet. The home-screen cover's shine plays once.
- Sokoban: ramps rise in the direction they can be crossed and drop off at the far end; steps stay within their tile; glued boxes sit in a puddle of glue; doors sink into the floor as they open, their glow going out, without vanishing first; belts' rails are lit the same way on straights and curves, merges join without a gap, and a curve's end roller sits in front of its chevrons; lasers show during the level's intro and pulse together with their emitter; the open lock is a plain steel frame.
- Sokoban: a closing door no longer flickers before it rises, and a door standing up is drawn in front of a box behind it. Shadows of boxes, doors, locks and exits no longer fall onto the wall in front of them.
- Sokoban: the board draws everything that stands up (boxes, raised doors, the player) back row to front, so whatever is in front always overlaps what is behind it.
- Sokoban: a closed door is no taller than its tile again, its top level with the walls; opening, it stretches flat into its slot while its bars fade out in its middle.
- Sokoban level editor: the board no longer moves when problems with the level appear or go away
- Sokoban: a box can no longer be pushed onto a conveyor belt against its direction. The 23 levels that needed such a push were replaced with new levels of the same difficulty in the same place; your progress on all other levels is kept.
- 35 levels where a tile only saved some walking were replaced with new levels of the same difficulty in the same place, so every tile in a level now matters for its solution. Your progress on all other levels is kept.

## v0.1.0 (2026-12-07)

### Minor changes

- The games can be installed on the home screen and played offline, and levels can be rated with one to five stars. They are now served by their own server, available as the Docker image masch0212/games.
- When a new version of the app is ready, a Reload button on the overview switches to it right away.

### Patch changes

- Endless mode finds levels of the wanted difficulty faster, especially large and hard ones
- On iOS, the top of the installed app is no longer blurred.
