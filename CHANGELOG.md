# Changelog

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
