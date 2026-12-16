# Changelog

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
