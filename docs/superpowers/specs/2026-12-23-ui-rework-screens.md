# The new look: every screen

**Approved screens: [Games UI rework](https://claude.ai/artifact/GeiV5mbTFCLXJK8BX8Cg1Z)**. The board `Hub-Daily` below is the file
`project/R3-Hub-Daily.dc.html` there; read it with the claude-artifacts tools (`read_file`) in a session of the owner.

The second part of [the design](2026-12-23-ui-rework-design.md): what was decided for each screen, in the owner’s canvas’s own
words. “Today” means the app before the rework (1.10.0). The boards are named without their `R3-` prefix.

## Play areas: Crates

### Playing

Boards: `Crates-Desktop-Top`, `Crates-Side`, `Crates-Tablet-Side`, `Crates-Tablet`, `Crates`

Back is always at the top left, on phones as an icon alone; it is not mirrored for the left hand. The small bars at
the level are its difficulty: how many are lit and their colour. That way it also reads without telling colours apart.

### Left hand and arrow buttons

Boards: `Crates-Arrows-Side`, `Crates-Arrows`, `Crates-Left-Side`, `Crates-Left`

Left hand, upright: Undo and Tip stand at the left, More at the right. On its side: More, Tip and Undo stand at the left
below Back, the level and its numbers move to the right. Back stays at the top left.

Arrow buttons (Crates only): the board gets a little smaller, nothing lies over it. Upright they stand in the corner of
the hand; Restart above More and Tip above Undo take the other side, on levels with magnets a small Pull floats over the board, above the arrow buttons. On its side they stand below Tip and Undo, on the side of the
hand.

### Menu: drawer on touch, More on desktop

Boards: `Crates-Desktop-More`, `Crates-Drawer`, `Crates-Restart`

The drawer has two groups. First what belongs to the level: what 3 stars take, Restart, Help, Edit a copy and Keep
playing. Below the line, as icons only, the app’s own: Settings, Achievements, Leaderboard. Without Edit a copy,
Restart and Help share the row. More on desktop has the same two groups; the icons show their name under the mouse. On
desktop More is at the far right in every game and holds Help; Restart is the first button on the left, in every game.

Crates and Bubbles have Restart beside the board too: next to More, on the side away from the edge, and with arrow
buttons on a phone above it, in landscape below it. Where a landscape window is too low for all, Pull floats small over
the board's corner. Restart asks like the one in the drawer.

Restart asks “Sure?” for three seconds once moves would be lost: with touch in every game, on desktop in Hive’s bar
as today (its clock starts over). Elsewhere on desktop a click or R restarts at once.

“Edit a copy” is only there once the level is beaten, in all three games, and never on the player’s own levels.

### How others did

Boards: `Crates-Results`, `Crates-Desktop-Results`

The line with your best result is a button: it opens how others did. It replaces the “Results” button of the daily
levels. The line with your best result in the drawer (on desktop in More) also shows your place on this level. A tap
turns the drawer over to this list; the arrow leads back. On desktop the More menu turns over the same way, in its
place under the button, and the list scrolls inside it. Not solved yet: the line says how many players solved it. The
same in all three games, on campaign, daily and holiday levels.

### Tip, stuck and own levels

Boards: `Crates-Stuck-Side`, `Crates-Stuck`, `Crates-Tip`, `Crates-Own`, `Crates-Stuck-Closed`, `Crates-Tip-Closed`,
`Crates-Own-Info`

Stuck: a red button takes the place of Tip, which gives none while stuck. The message opens by itself once; the cross
or a tap on the red button closes it, and you can play on. The red button stays until there is a solution again and
opens the message any time. Restart in it starts over at once, without asking.

Tip: a tap on it closes the message, another one opens it again without costing a tip, as long as the arrow is there.
The next move takes both away. Tip is only there on levels that give tips (Hard and up), as today.

An own level without a checked solution has “Not checked” in place of its difficulty, no tips and no stuck warning.
Nothing opens by itself; a tap on it tells what it means.

### Levels with magnets: Pull

Boards: `Crates-Pull`, `Crates-Pull-Arrows`, `Crates-Pull-Side`, `Crates-Stuck-Desktop`

Pull is only there on levels with magnets, beside Tip. It counts the pulls left and stays pressed in until the next
move has pulled a crate; Pim shows the magnets he holds. Key P, or Shift with a direction.

### Level won

Boards: `Crates-Win`, `Crates-Win-2`, `Crates-Win-Side`, `Crates-Win-Desktop`

The same win dialog in all three games: Pim dances on top, then title, stars, the numbers, one sentence about what
comes next, how others did, and the buttons. Only the confetti differs: crates, bubbles or honey cells.

The stars pop in one after the other, the moves count up, as today. The badges are stamped on below the stars with
today’s animation: each drops in large, hits the dialog with a ring and stays a little tilted, first Flawless, then
the blue one on top. Their space is always kept, also when none comes, so it gives nothing away and nothing moves.
With reduced motion everything is simply there.

Next level is the large button (Enter), then Again and back to where you came from. After the last level there is no
Next level: Again is the large one.

Three stars: gold title and rays. Two: green title. One: blue title. The line for 3 stars tells how to get them. Rate
this level only in Crates, only on levels that can be rated; after voting it shows your stars.

Tablets use the desktop’s dialog.

## Play areas: Bubbles

### Playing

Boards: `Bubbles-Desktop`, `Bubbles-Left`, `Bubbles-Side`, `Bubbles-Tablet-Side`, `Bubbles-Tablet`, `Bubbles`

The plate on the cannon counts the bubbles left. The points are inside the star meter. Swap: tap the raised bubble
with the arrows, or the cannon.

Pim and the swap bubble stand on the side of the hand you play with.

### Menu

Boards: `Bubbles-Drawer`



### Power-ups, step by step

Boards: `Bubbles-Charging`, `Bubbles-Power`, `Bubbles-Ready`, `Bubbles-Loaded`

Power turns violet when one is ready; its ring fills up towards the next, and a tap opens the three to pick from.

A power-up in the cannon: the button turns into “Put back”; Escape does the same.

### Running out of bubbles

Boards: `Bubbles-Doomed`, `Bubbles-Low`

Bubbles left: at three and fewer the plate turns red and pulses, so it needs no message. Rows out of sight hang as a
tab from the top edge. On levels with fireflies their number is at the top right (on desktop and on its side beside
the points).

No way to win: the same as “Stuck” in Crates. The message opens by itself once and can be closed; the red button stays
beside Power until there is a way again.

### Zen

Boards: `Zen`, `Zen-Drawer`

Zen and Rush have no level, so neither difficulty nor results; their list is in Leaderboard.

Zen: New board is in the drawer, in Restart’s place, and asks first when the board is under way.

### Rush

Boards: `Rush`, `Rush-Start`, `Rush-Side`, `Rush-Desktop`, `Rush-Over`

Rush: Faster works as long as it is held, on the side of the hand you play with (key F); Restart is in the drawer, on
desktop in the bar. The dashed line is where the run ends. Swap works as in the levels.

The end of a run: the time in large, and Leaderboard instead of how others did. Without a new best the title is “Run
over”, with your best time below.

### Level won

Boards: `Bubbles-Win`, `Bubbles-Win-Side`, `Bubbles-Win-Desktop`

The same dialog as in Crates, with points, the points for 3 stars, and your shots against the best known. What the
shots left were worth is in the sentence below, no longer in a line of its own.

### Level lost

Boards: `Bubbles-Lost`, `Bubbles-Short`, `Bubbles-Lost-Side`, `Bubbles-Lost-Desktop`

Lost is not a dialog in the middle: the card covers only the cannon, which has nothing left to shoot, so you see what
is still hanging and can decide between Undo and Try again. On desktop and on its side it stands beside the board.

Two cases: no bubbles left (with fireflies: how many are still caught), or the board cleared with too few points for
one star; then the star meter at the top shows how much is missing.

Pim is shocked for a moment, then only looks a little sad. The back button at the top left stays usable.

## Play areas: Hive

### Playing

Boards: `Hive-Desktop`, `Hive-Side`, `Hive-Tablet-Side`, `Hive-Tablet`, `Hive`

On the phone, only the sign with the honey left stays: upright above More, which is at the bottom left as in the other
games; on its side in the bottom left corner. Pim is just outside the screen: he looks in when something happens (see
“Pim and the bees” below). On tablet and desktop he stands on his ledge under the sign, as in the app.

The clock face fills up until the target time, the small number with it (on the phone below the time, which leaves
more room for the name of the level and for the comb).

Upright, the switch is exactly in the middle; on its side it stands on end, halfway up the right edge, under the right
thumb. On desktop there is no switch: left click says honey, right click empty.

Left-handed, the sign, More and Pim are on the right.

### Menu and pause

Boards: `Hive-Drawer`, `Hive-Desktop-More`

Opening the drawer pauses the game, so it replaces the pause screen: the clock stands still, highlighted and with a
pause sign on it, and the clues are hidden, as today. On touch, a tap on the clock opens the drawer too; a tap on the
highlighted clock closes it and the game goes on. A level with progress opens with the drawer already open. On desktop
the bar has Restart, Tip, Pause and More; More pauses too.

### Zoomed in and moved

Boards: `Hive-Tablet-Zoom`, `Hive-Zoom`

The board is a layer over the whole screen, without a frame. Zoomed in or moved, it runs to every edge and passes
under the buttons, the info, the honey sign and Pim. All of those are solid, and the level gets a plate as soon as the
board is behind it, so everything stays readable. The board can be moved far enough that every cell comes out from
under the buttons.

### Pim and the bees on the phone

Boards: `Hive-Bee`, `Hive-Mistake`

Pim on the phone: he is always just outside the left edge (left-handed: the right one). Honey found: the bee flies in
from there. A mistake: he looks in, shocked, beside the explanation, and stays until it is closed. A win: he hops in
and dances on top of the dialog (see “Level won”). He never takes a tap: the board under him still works. With reduced
motion he just appears, without moving.

### Tips and mistakes in words

Boards: `Hive-Explained`, `Hive-Tip`, `Hive-Tip-Side`, `Hive-Explained-Desktop`, `Hive-Tip-Closed`

A tip or a mistake in words sits beside the honey sign, on desktop to the right of the comb, on a phone on its side at
the top; it moves to the other end when it would cover its cell; it can grow upwards for longer texts. “How it works”
opens the guide at this technique. “Understood” closes only the text: the highlight stays until its cell is opened. A
second tap on Tip hides the highlight too, as today; another shows both again, at no cost. Hide closes the mistake:
text and red marks go, and on the phone Pim leaves the screen again. The bar at the bottom of Tip fills until the next
one is there, the number says how many you have; both on desktop too.

### Level won

Boards: `Hive-Win`, `Hive-Win-Tip`, `Hive-Win-Side`, `Hive-Win-Desktop`

The same dialog as in Crates, with mistakes, the mistakes allowed for 3 stars, and your time against the target; Pim
wears his beekeeper’s hat.

Solved with a tip: silver stars, no rays and no badges, and the sentence says how they turn gold. The same in Crates.

## Play areas: rules for every game

### Long names

Boards: `Names`

The place of the name keeps its size. A name that does not fit first gets smaller, then takes a second line, then ends
in “…”. The drawer always shows it in full, with the author, or the year of a holiday level. Where there is more room
(tablet, desktop) the name gets more of it by the same rule.

### Rules for building it

No text on a play area may shift the layout. Every value that changes (time, target time, moves, mistakes, points,
bubbles and honey left, level number, badges) gets a box of fixed size, with digits of equal width. The box is sized
for the usual longest value, such as 59:59. A longer one, such as 1:23:45, makes the text smaller, never the box
bigger. The same goes for button labels in longer languages. Check every play area with the longest values, on the
smallest phone too.

Opening something from the drawer or from More never loses the level. Settings, Achievements and Leaderboard open as a
dialog over the level, see Settings, “Over a level”. The pages stay for the home screen and for links. Crates and
Bubbles save the level in play, as Hive does already, so it also comes back after changing the language, signing in or
when the phone closes the app.

Messages in every game lie over the board, as a bubble at the button they belong to. Nothing moves, and no room is
kept free for them. Every message can be closed without doing anything else, and its button opens it again as long as
it holds, at no cost. What helps right away is a button in it. Looking for a tip and no tip found use the same bubble
and go with the next move.

Players without a username do not exist for others. They are in no list, and no place or count includes them. Without
a username you see your own best result and the list, but no place.
The best result shows its stars and badges, in Hive the best time as well. The win dialog also has the line to how
others did, in every game (it replaces the Results button of the daily levels).

The keys are in Help, in every game: the line under the board is gone.

What looks the same in several games is one shared component, so the views stay consistent. A change is then made
once, not three times.

Shared: the hub’s frame (bar, tabs, More), the Next up and Today cards, the level tile and its list, the filters,
today’s players, the week’s frame, the holiday list and board, difficulty and size bars, the Options dialog, the
Workshop’s cards and menus, the play area’s bar and drawer, messages, the win dialog, the leaderboard.

Each game brings only its own: name and colours, picture of a level, words and units (moves, points, time), names of
its badges, the look of a day in the week, its features or clues, and views no other game has (Rush, Zen, Legacy).

Two things that only look alike by chance may stay apart; when in doubt, share.

Today each game has its own copy of most hub views; only some parts are shared already, such as the filters, the
difficulty bar and the holiday board.

## Home

### Home

Boards: `Home`, `Home-Side`, `Home-Desktop`, `Home-Tablet-Side`, `Home-Tablet`

The strip on top is new: today’s challenge of every game in one place. A tick means solved, “!” means it waits; a tap
opens it. Pim looks happier the more you have solved.

Each game shows how far you are, and its button continues with your next level at once. A tap anywhere else on the
card opens the game’s own page, as today.

Tablet upright: as on the phone, with wider cards. On its side: as on the desktop.

### At Christmas

Boards: `Home-Christmas`, `Home-Desktop-Christmas`

Snow on the cards, lights along the top, falling snow, Pim in a hat. The greeting and today’s door take the place of
the strip’s title, so nothing moves. The other holidays do the same with their own things: bats and pumpkins, eggs and
flowers.

With reduced motion the snow stands still and the lights do not blink.

### Messages: sign in

Boards: `Home-Sign-In`, `Home-Sign-In-Side`, `Home-Sign-In-Desktop`, `Home-Sign-In-Tablet-Side`, `Home-Sign-In-Tablet`

Messages are cards between the title and today’s challenges, one at a time. The question about signing in is no longer
a dialog that you have to answer before you can play.

The cross means “play without signing in”. It is asked only once; Settings, Account has it at any time.

The card is there when the page opens. If it comes later, it waits for the next visit, so nothing moves under your
finger. At the first start it may still come while the question about sound covers the page.

### Messages: a new version

Boards: `Home-Update`, `Home-Update-Side`, `Home-Update-Desktop`, `Home-Update-Tablet-Side`, `Home-Update-Tablet`

Stays until you update. The cross puts it off until the next time you open the app.

### Every message

Boards: `Home-Messages`

All of them, in the order they take turns, the most important first:

1. How signing in went (signed in, did not work, cancelled)
2. Choose a username, once after the first sign-in
3. Sign in, once
4. A new version
5. Install, on iPhone and iPad only

The cross at the username means “no username”; you can choose one later in Settings.

The questions about sound on the first start: see Dialogs.

## Overview: Crates (the model for every game)

### Levels

Boards: `Hub`, `Hub-More`, `Hub-Side`, `Hub-Desktop`, `Hub-Scrolled`, `Hub-Levels-Tablet-Side`, `Hub-Levels-Tablet`

On the phone the four tabs move to the bottom, where the thumb is, and all keep their names. On its side they stand at
the left edge, on the desktop in the bar. The dot on Challenges: today’s is still waiting.

All levels stand in one long list, as today. While your next level is out of view, a button floats above the tabs and
scrolls to it; its arrow points up or down. The filters stay on top while you scroll. On the desktop and on its side
the list opens at your next level.

Pim sits on your next level.

Help, Settings, Achievements and Leaderboard are behind More. Its menu opens right at the button, on every screen:
here from the top right, in the play area on the phone as a drawer at the bottom, where the button is. It looks the
same everywhere: raised buttons in a panel, More outlined in gold while it is open. A tap beside it or on More closes
it. While a filter is on, only the matching levels show, as today.

Difficulty on the levels: dots as today, half as large again, on locked ones too.

Badges: Optimal lies on top of Flawless, as today, and never comes without it. They sit at the bottom edge, where Pim
sits on your next level, and cover a little of the stars: a badge always means all three. They end before the level
below.

Tablet: on its side it looks like the desktop, only narrower. Upright there is no room for two columns: Next up,
today’s challenge and your totals share one row above the levels, and the tabs are at the bottom, as on the phone. All
four tabs of the hub follow this.

### Challenges

Boards: `Hub-Daily`, `Hub-Daily-Desktop`, `Week-Others`, `Hub-Daily-Scrolled`, `Week-Full`, `Hub-Daily-Tablet-Side`,
`Hub-Daily-Tablet`

Today’s level has the same card as Next up on Levels and is one tap away.

Today’s players: best result first; players with the same result are ordered by their days in a row (the flame). Those
who have a streak but have not solved today’s come after them. The phone shows the first three, the desktop six, a
tablet five on its side and three upright; All 23 opens the whole list. Your own row stays at the bottom until you
solve today’s, then it moves to your place, or stays below if that is further down. As everywhere, only players with a
username are listed. Offline, only your own row shows; without an account you see the others, as today.

The week: each day is a crate. Solved, it stands on its goal and glows green; today’s is one push below its goal, with
Pim behind it; a missed one looks the same, only duller. Days to come are empty spots with a lock. Solving a day
pushes its crate up onto the goal. Stars and badges sit as on the level tiles; days still open show their difficulty
instead. A clock marks a day solved later. Sunday’s crate is the widest.

Bubbles and Hive have the same week with their own things: bubbles that are popped once solved, and cells of wax that
turn to honey.

### Endless

Boards: `Hub-Endless`, `Hub-Endless-Options`, `Hub-Endless-Set`, `Hub-Endless-Exact`, `Hub-Endless-Desktop`,
`Hub-Endless-Options-Desktop`, `Hub-Endless-Tablet-Side`, `Hub-Endless-Tablet`

Endless: choose the difficulty by pulling the two handles, then New level. Your own levels are below, newest first.

Options replaces Play custom: it makes no level, it saves how New level makes them from now on. Difficulty stays
outside, as it changes most often. While something differs from the start, Options has a gold edge and a dot, and the
line below says what; Reset brings the start back.

Size is a bar with two handles, like Difficulty; both on one stop means that size alone. New level takes a size within
it that suits the difficulty.

Features have two ways. Surprise me: a random mix of everything that is switched on, so what a player does not like
can be taken out. Only my pick: nothing but what is chosen; nothing chosen gives plain levels. Each way keeps its own
choice when you switch. The pictures are the game’s own tiles; a tap switches one on or off, All and None switch every
one.

Bubbles and Hive use the same dialog: Bubbles has its special bubbles and no size, Hive has cells, size and clues. The
list scrolls, Reset and Save stay. Closing without saving changes nothing.

On large screens New level and Options stand on the left, your levels on the right. Options opens as a dialog in the
middle. Its parts stand in two columns, so the bars, switches and buttons stay as wide as on a phone and nothing has
to scroll; in Bubbles, which has only one part, the dialog is narrower instead. An upright tablet stacks the two
parts, like the phone.

### At Christmas

Boards: `Hub-Christmas`, `Hub-Advent`, `Hub-Desktop-Christmas`, `Hub-Advent-Desktop`, `Hub-Tablet-Side`, `Hub-Tablet`,
`Hub-Advent-Tablet-Side`, `Hub-Advent-Tablet`

While a holiday runs, its levels get a card of their own on Levels, and the full calendar is under Challenges,
Holidays. The calendar itself is no longer on Levels, so your next level stays in view. On the phone, past holidays
are below the calendar.

On large screens the holidays stand in a list on the left, the one that is on first, and the chosen one opens on the
right with its own board (doors, pumpkins, eggs, rockets). The list takes the place of today’s drop-down. An upright
tablet shows them below each other, like the phone.

The year in review uses the same kind of card in the same place.

On an upright tablet the holiday’s card takes the place of the totals while the holiday runs.

### Workshop

Boards: `Hub-Workshop`, `Hub-Workshop-Menu`, `Hub-Workshop-Menu-Shared`, `Hub-Workshop-Delete`, `Hub-Workshop-Others`,
`Hub-Workshop-Filter`, `Hub-Workshop-Filtered`, `Hub-Workshop-Desktop`, `Hub-Workshop-Others-Desktop`,
`Hub-Workshop-Tablet-Side`, `Hub-Workshop-Others-Tablet-Side`, `Hub-Workshop-Tablet`, `Hub-Workshop-Others-Tablet`

Two parts, switched as in Challenges. It opens on My levels, for a player without any on Other players.

My levels: New level on top, then Drafts, last changed first, then Shared, newest first. A group without levels is
left out. Play is on every level. The three dots open a menu right at the button, in the style of More, and above it
when there is no room below. A draft: Edit, Share (once the level is checked), Delete, which asks first. A shared
level: View, Edit a copy, Copy link.

Other players: search finds level names and players. Filter holds difficulty, my own result and the order. Its button
says how many levels are left before it closes. While a filter is on, it shows as on Endless: gold edge, dot, and a
line that says what, with Reset. The filter stays when you play a level and come back.

On the desktop and on a tablet on its side there is room to keep the filter open on the left. It works at once,
without a button to confirm. Upright, a tablet has the Filter button, as on the phone. The levels stand in two
columns.

## Overview: Bubbles

### Levels

Boards: `Bubbles-Hub-Levels`, `Bubbles-Hub-Levels-Side`, `Bubbles-Hub-Levels-Desktop`,
`Bubbles-Hub-Levels-Tablet-Side`, `Bubbles-Hub-Levels-Tablet`

Bubbles’ hub follows the Crates hub: everything you settled there holds here too. These notes name only what differs.

The small Beta sign sits at the name. The cards for the next level and for today’s challenge show the level itself, as
in Crates.

At Christmas: the same as in Crates, with garland, snow and the calendar’s card, so it is not drawn again.

### Challenges

Boards: `Bubbles-Hub-Daily`, `Bubbles-Hub-Daily-Scrolled`, `Bubbles-Hub-Daily-Desktop`,
`Bubbles-Hub-Daily-Tablet-Side`, `Bubbles-Hub-Daily-Tablet`

Three views: Daily, Holidays and Rush, which Bubbles alone has.

The week is a string of seven bubbles that grow with the difficulty. A solved day is popped. Under the week’s name
stands its special bubble. Today’s players show points instead of moves.

Holidays looks and works as in Crates.

### Rush

Boards: `Bubbles-Hub-Rush`, `Bubbles-Hub-Rush-Desktop`, `Bubbles-Hub-Rush-Tablet-Side`, `Bubbles-Hub-Rush-Tablet`

One large card: your best time and Start. Below it the first three of the leaderboard and your own place, then the
rules in three short points.

On large screens the leaderboard shows more places and stands on the left; the card gets the space for the picture.

### Endless

Boards: `Bubbles-Hub-Endless`, `Bubbles-Hub-Endless-Options`, `Bubbles-Hub-Endless-Desktop`,
`Bubbles-Hub-Endless-Options-Desktop`, `Bubbles-Hub-Endless-Tablet-Side`, `Bubbles-Hub-Endless-Tablet`

As in Crates, with special bubbles instead of features and no size.

New: a switch on top, New levels and Zen.

### Zen

Boards: `Bubbles-Hub-Zen`, `Bubbles-Hub-Zen-Desktop`, `Bubbles-Hub-Zen-Tablet-Side`, `Bubbles-Hub-Zen-Tablet`

Zen lives under Endless: it is a board without end, so it fits there, just as Rush sits under Challenges. Bubbles has
the same four tabs as the other games.

The card: your points in all, how far the waiting board is, and Continue. Without a board it says Start.

### Workshop

Boards: `Bubbles-Hub-Workshop`, `Bubbles-Hub-Workshop-Others`, `Bubbles-Hub-Workshop-Desktop`,
`Bubbles-Hub-Workshop-Others-Desktop`, `Bubbles-Hub-Workshop-Tablet-Side`, `Bubbles-Hub-Workshop-Others-Tablet-Side`,
`Bubbles-Hub-Workshop-Tablet`, `Bubbles-Hub-Workshop-Others-Tablet`

As in Crates: My levels with drafts and shared levels, Other players with search and filter, the same menus. Shared
levels show their points instead of moves.

### Zen has moved

Boards: `Bubbles-Hub-Zen-Moved`, `Bubbles-Hub-Zen-Moved-Side`, `Bubbles-Hub-Zen-Moved-Desktop`,
`Bubbles-Hub-Zen-Moved-Tablet-Side`, `Bubbles-Hub-Zen-Moved-Tablet`

For players who have played Zen before: they have points or a waiting board, on this device or in their account.
Nobody else sees it.

It comes up the first time they open Bubbles’ hub after the update, on any tab, and points at Endless. Go to Zen opens
Endless with the switch on Zen.

It stays until Go to Zen, Got it, or until they find Zen themselves; then it never comes back. It covers no tab, and
the page behind it stays usable.

What’s new gets a line about it as well, for the same players only. It is in the first card of What’s new.

Old links to the Zen tab open its new place.

## Overview: Hive

### Levels

Boards: `Hive-Hub-Levels`, `Hive-Hub-Levels-Scrolled`, `Hive-Hub-Levels-Side`, `Hive-Hub-Levels-Desktop`,
`Hive-Hub-Levels-Tablet-Side`, `Hive-Hub-Levels-Tablet`

Hive’s hub follows the Crates hub too. These notes name only what differs.

A level you have begun: the card says In play and Resume and shows the comb as you left it, and its tile has a dashed
line inside.

Lessons keep their violet corner. A line, All clues taught, ends the introduction.

Solved with a tip: silver stars and a small bulb at the corner, no badges.

The second badge is Swift.

At Christmas: the same as in Crates, so it is not drawn again.

### Challenges

Boards: `Hive-Hub-Daily`, `Hive-Hub-Daily-Scrolled`, `Hive-Hub-Daily-Desktop`, `Hive-Hub-Daily-Tablet-Side`,
`Hive-Hub-Daily-Tablet`

Three views: Daily, Holidays and Legacy, which Hive alone has.

The week is seven cells of the comb: wax until you solve the day, then honey. A small clock marks a day solved later.
Under the week’s name stand its cells. Today’s players show the time. The card shows today’s comb as it starts.

Holidays looks and works as in Crates.

### Legacy

Boards: `Hive-Hub-Legacy`, `Hive-Hub-Legacy-Groups`, `Hive-Hub-Legacy-Filter`, `Hive-Hub-Legacy-Daily`,
`Hive-Hub-Legacy-Desktop`, `Hive-Hub-Legacy-Tablet-Side`, `Hive-Hub-Legacy-Tablet`

The levels from before the difficulty changed. Three collections: Campaign, Daily challenges, Holidays. All levels are
open.

On a phone the wide button opens the collections, like the week’s button on Daily. Filter holds the difficulties with
their numbers, instead of a row of chips. While it is on, it shows as in the Workshop.

On large screens both stay open on the left.

Extreme and Unfair carry their own sign beside the dots: a flame and a warning. The old dailies are named by their
date and grouped by month; the holidays look the same, grouped by holiday.

### Endless

Boards: `Hive-Hub-Endless`, `Hive-Hub-Endless-Options`, `Hive-Hub-Endless-Desktop`,
`Hive-Hub-Endless-Options-Desktop`, `Hive-Hub-Endless-Tablet-Side`, `Hive-Hub-Endless-Tablet`

As in Crates, with clues instead of features.

The cells (hexagons, octagons, blocks) move from the page into Options.

Extreme is the last stop on the difficulty bar, marked with a flame. Today it can only be chosen in Play custom, which
Options replaces. It is outside the range unless the player pulls the handle there.

### Workshop

Boards: `Hive-Hub-Workshop`, `Hive-Hub-Workshop-Others`, `Hive-Hub-Workshop-Desktop`,
`Hive-Hub-Workshop-Others-Desktop`, `Hive-Hub-Workshop-Tablet-Side`, `Hive-Hub-Workshop-Others-Tablet-Side`,
`Hive-Hub-Workshop-Tablet`, `Hive-Hub-Workshop-Others-Tablet`

As in Crates: My levels with drafts and shared levels, Other players with search and filter, the same menus. Shared
levels show the par time instead of moves, and the filter says Not Swift yet.

## Settings

### General

Boards: `Settings`, `Settings-Side`, `Settings-Desktop`, `Settings-Tablet-Side`, `Settings-Tablet`

Settings, Achievements and Leaderboard use the same frame as the games’ pages: four tabs at the bottom on a phone, on
the left with the phone on its side, in the bar on a desktop. The two buttons at the top right lead to the other two
pages.

The long list of today is split in four: what everyone sets once (General), Pim’s wardrobe, the account, and your
statistics.

Everything works at once, there is no Save. Moving the effects’ volume plays a sound, as today.

Touch controls: the hand counts for all three games, the arrow buttons only for Crates; they stand on the side of that
hand. Both can also be set in Help, as today, and count only on this device.

With “Device” the look and the language follow the device.

The testing options and the link for admins stay, for those who have them. They are not drawn.

### Pim

Boards: `Settings-Pim`, `Settings-Pim-Side`, `Settings-Pim-Desktop`, `Settings-Pim-Tablet-Side`, `Settings-Pim-Tablet`

Pim stands at the top in what you pick, right away and large, and hops when you change it.

Outfits you do not have yet stay a surprise: only the holiday they come with is shown.

“On holidays” is the default: Pim dresses up on the holidays and wears nothing on other days.

The line “Christmas is on” is new. It shows on a holiday only, on larger screens and with the phone on its side.

### Account

Boards: `Settings-Account`, `Settings-Account-Side`, `Settings-Account-Desktop`, `Settings-Account-Tablet-Side`,
`Settings-Account-Tablet`

The username now belongs to the account, not to a part of its own. The pencil turns the name into a field with Save
and Remove. Without a name: see the next row.

The line below the name says how syncing goes: synced, syncing, offline, or could not sync.

Remove shows only while there is more than one sign-in. Delete account asks once more before it does anything.

### Account, not signed in

Boards: `Settings-Account-Out`, `Settings-Account-Out-Side`, `Settings-Account-Out-Desktop`,
`Settings-Account-Out-Tablet-Side`, `Settings-Account-Out-Tablet`

The buttons come first, what it is good for next to or below them.

Where the server offers no sign-in, the tab is left out, as are the leaderboard and its buttons.

### Statistics

Boards: `Settings-Stats`, `Settings-Stats-Side`, `Settings-Stats-Desktop`, `Settings-Stats-Tablet-Side`,
`Settings-Stats-Tablet`

The same numbers as today, in cards. The levels of all games now stand side by side in one table.

A tap on a column shows its day and time; Table shows the days as a list.

Not signed in: only what this device knows, with a line that says so and no table of levels.

### Over a level

Boards: `Settings-Dialog`, `Settings-Dialog-Side`, `Settings-Dialog-Desktop`, `Settings-Dialog-Tablet-Side`,
`Settings-Dialog-Tablet`

Opened from the drawer or from More, Settings lies over the level. Closing it brings you back to the same move. In
Rush and Hive the clock stands still meanwhile.

On a phone it fills the screen, with a cross instead of the way back. The dialog keeps its size when you change tabs;
what is longer scrolls.

Achievements and Leaderboard open the same way, on the tab of the game you are playing.

### Account, signed in without a username

Boards: `Settings-Account-No-Name`, `Settings-Account-Naming`, `Settings-Account-No-Name-Side`,
`Settings-Account-No-Name-Desktop`, `Settings-Account-No-Name-Tablet-Side`, `Settings-Account-No-Name-Tablet`

The place of the name says that there is none, and one button offers to choose one. Everything else stays the same:
progress syncs without a username too.

The button opens the field in the card. The cross closes it again without a name.

Removing your username brings you back here.

## Achievements

### Overview

Boards: `Achievements`, `Achievements-Side`, `Achievements-Desktop`, `Achievements-Tablet-Side`,
`Achievements-Tablet`, `Achievements-Scrolled`

New: “Almost there”, the three achievements you are closest to. It gives you something to aim for, instead of only
looking back.

The ring round a game’s icon fills with its medals. A tap opens the game’s tab.

New: “Top collectors”, who has earned the most achievements over all games. It shows the first three, and you with the
players right before and after you. With the same number, more medals come first. “Show all players” opens the whole
list in a dialog (next row).

As in the leaderboard, only players with a username are in it. Without one, a line tells how to get on it. It adds
nothing to the leaderboard’s points.

With nothing earned yet, “Recently earned” is left out.

### One game

Boards: `Achievements-Crates`, `Achievements-Crates-Side`, `Achievements-Crates-Desktop`,
`Achievements-Crates-Tablet-Side`, `Achievements-Crates-Tablet`

The buttons jump to a section and show how many you have in each. While you scroll, the one you are in is marked.

The icon’s medal is the highest you have; the bar runs to the next one. The three dots are the medals: filled is
yours, and the number says how many players have it.

A tap on an achievement shows the goal of every medal and the day you earned it. Today that is only there with a
mouse.

Bubbles and Hive look the same, with their own sections.

### All players

Boards: `Achievements-Players`, `Achievements-Players-Side`, `Achievements-Players-Desktop`,
`Achievements-Players-Tablet-Side`, `Achievements-Players-Tablet`

“Show all players” opens everyone in a dialog. The heading and the cross stay while the list scrolls.

The list opens at your own row, so on a small screen you may start further down.

When Achievements itself lies over a level, no second dialog opens: the list takes the place of the overview, with an
arrow back, like the results in the drawer.

## Leaderboard

### Overall

Boards: `Leaderboard`, `Leaderboard-Side`, `Leaderboard-Desktop`, `Leaderboard-Tablet-Side`, `Leaderboard-Tablet`

Your own place comes first, with how far it is to the next one. The first three stand on the podium, everyone else is
in the list.

How points are counted is folded away: a tap opens the text of today.

The icons in the list: stars, badges, levels solved. The first three show theirs after a tap on them.

Players without a username are in no list and no count.

### A game with several boards

Boards: `Leaderboard-Rush`, `Leaderboard-Rush-Side`, `Leaderboard-Rush-Desktop`, `Leaderboard-Rush-Tablet-Side`,
`Leaderboard-Rush-Tablet`

Bubbles has three boards (Levels, Zen, Rush), Hive two (Levels, Legacy). The switch sits on top of the page, as on
Challenges and Endless.

Rush shows times, Zen points. Neither adds to the overall score.

If you are further down than the list goes, your row stands at its end, after the dots.

### Not signed in

Boards: `Leaderboard-Out`, `Leaderboard-Out-Side`, `Leaderboard-Out-Desktop`, `Leaderboard-Out-Tablet-Side`,
`Leaderboard-Out-Tablet`

Everyone can look. The card takes the place of your own rank:

Not signed in: “Want to be on it?” and Sign in.
Signed in, no username: see the next row.
Nothing solved yet: “Solve a level and you are on it”.

An empty board and one that could not be loaded get a card with Pim as well, the second with Try again.

### Signed in without a username

Boards: `Leaderboard-No-Name`, `Leaderboard-Naming`, `Leaderboard-No-Name-Side`, `Leaderboard-No-Name-Desktop`,
`Leaderboard-No-Name-Tablet-Side`, `Leaderboard-No-Name-Tablet`

The same card, but it asks for a username instead of signing in.

The button opens the field right in the card, so nobody has to go to Settings for it. After Save the card turns into
your own place, and you are in the list.

The cross closes the field again without a name.

## Level editors

### Crates

Boards: `Editor-Crates`, `Editor-Crates-Side`, `Editor-Crates-Desktop`, `Editor-Crates-Tablet-Side`,
`Editor-Crates-Tablet`

One frame for all three editors, built like the play areas: back, name and result at the top, everything for drawing
near the thumb.

The name is changed in place, as today. Below it: the difficulty and whether the level can be solved. The dot on Save
says there is something to save.

Phone: the last tiles you used, and one button for all the others. That leaves the room to the board. Two fingers zoom
in on a big room (new in Crates).

Tablet and desktop: there is space, so every tile is always there.

New for all three: Erase and Redo are buttons. Until now a phone had no Redo, and Crates had Erase only on the right
mouse button.

### Crates: tools and More

Boards: `Editor-Crates-All`, `Editor-Crates-Grow`, `Editor-Crates-More`, `Editor-Crates-Name`,
`Editor-Crates-Name-Side`, `Editor-Crates-All-Side`, `Editor-Crates-More-Side`, `Editor-Crates-More-Desktop`,
`Editor-Crates-Tips`

All tiles, in the groups of today. The sheet scrolls. A tap picks the tile and closes the sheet; the tile then stands
first in the row, with its name shown for a moment. Today a touch screen never shows the names.

More holds what you need only now and then. On the desktop Share has its own button.

The room has no fixed size, as in Hive. The dots go on around it: draw on them and the room grows, with its walls
coming by themselves. Paint the edge with walls and it shrinks. Width and height are gone. One free ring always stays
in view, so there is somewhere to draw. While it grows, a small label shows the size; at 24 × 20, today’s limit, the
dots end and a bubble says why.

Clear is new for Crates: back to the small empty room.

Changing the name: a tap on the name or its pencil opens the field at the top, above the keyboard. On a tablet and the
desktop you type right where the name stands.

How it works is new for Crates; the other two editors have it already.

### Crates: solution, problems, shared level

Boards: `Editor-Crates-Solution`, `Editor-Crates-Problems`, `Editor-Crates-No-Solution`, `Editor-Crates-Shared`,
`Editor-Crates-Solution-Side`, `Editor-Crates-Shared-Side`, `Editor-Crates-Solution-Desktop`,
`Editor-Crates-Problems-Desktop`, `Editor-Crates-Shared-Desktop`

Best solution: the player’s buttons take the place of the drawing tools. The slider is new, to jump to any move.

Problems: one red line that says how many. A tap opens the list as a bubble over the board, and closes it again.
Nothing on the screen moves. Play and Share wait until all is there.

No solution: Crates can still be played to try things out, so Play becomes “Try it”. Nothing is recorded, as today.

A shared level can’t be changed: no tools, only Edit a copy, Solution and Play.

### Bubbles

Boards: `Editor-Bubbles`, `Editor-Bubbles-Side`, `Editor-Bubbles-Desktop`, `Editor-Bubbles-Tablet-Side`,
`Editor-Bubbles-Tablet`

The colours are what you need all the time, so they are the row on the phone. The button before them holds the kind of
bubble.

The kinds are in two groups: those that take the colour you chose, and those without one. Today that is not visible.

A tall level scrolls with two fingers, from the walls or with the wheel, as today.

### Bubbles: tools and More

Boards: `Editor-Bubbles-All`, `Editor-Bubbles-More`, `Editor-Bubbles-Tips`, `Editor-Bubbles-All-Side`,
`Editor-Bubbles-More-Side`

Shuffle shots, Clear and the power meter are in More. Where the panel stands at the side, the power meter is in it.

Clear no longer asks “Sure?”: it empties the board, and Undo brings it back.

How it works opens by itself the first time, as today.

### Hive

Boards: `Editor-Hive`, `Editor-Hive-Side`, `Editor-Hive-Desktop`, `Editor-Hive-Tablet-Side`, `Editor-Hive-Tablet`

The same frame. The board lies behind the buttons and can be moved and zoomed.

The names stand below the clues, because a picture like -2- says little to someone new.

Erase draws gaps, like the right mouse button.

### Hive: tools, line clues, empty board

Boards: `Editor-Hive-All`, `Editor-Hive-More`, `Editor-Hive-Lines`, `Editor-Hive-Empty`, `Editor-Hive-Tips`,
`Editor-Hive-Shared`, `Editor-Hive-All-Side`, `Editor-Hive-More-Side`, `Editor-Hive-Lines-Desktop`,
`Editor-Hive-Empty-Desktop`, `Editor-Hive-More-Tablet`

Line clues: dots show where one can go. The hint can be closed and does not come back.

Empty board: the cell shape is chosen right on the board, only while it is empty. With Blocks, the tool that joins
cells comes into the first group.

How it works: five cards, as today.

### Share

Boards: `Editor-Share`, `Editor-Share-Side`, `Editor-Share-Desktop`, `Editor-Share-Tablet-Side`,
`Editor-Share-Tablet`, `Editor-Share-Signed-Out`, `Editor-Share-Error`

The same dialog in all three games.

The level’s name can still be changed here, because after sharing it can’t. It is the same name as in the editor and
changes there too. A level without a name starts with an empty field, and Share waits until there is one.

Not signed in: a button to sign in, instead of only a sentence that says where to do it.

No connection: the dialog stays open with what you typed, and Share becomes Try again.

While it is sending, the button shows “Sharing…” and can’t be pressed twice.

### Leaving with changes

Boards: `Editor-Leave`, `Editor-Leave-Side`, `Editor-Leave-Desktop`, `Editor-Leave-Tablet-Side`, `Editor-Leave-Tablet`

Today the browser asks, with only “leave” or “stay”. Our own dialog can also save.

It comes only when there is something to save. Back, Escape and the browser’s back button all lead here.

### Generate

Boards: `Editor-Generate`, `Editor-Generating`, `Editor-Generate-Desktop`, `Editor-Generating-Desktop`

The same dialog as the Options for Endless, except in Hive, where the level fills the comb you drew and has no size to
choose. In Crates the size is a choice here, now that the room has none.

If the comb is too small (under 7 cells), Generate says so in a bubble instead of a browser message.

“Making a level” will be the same for Endless.

## Dialogs

### Help

Boards: `Help`, `Help-Card`, `Help-Crates`, `Help-List-Side`, `Help-Side`, `Help-Desktop`, `Help-Tablet-Side`,
`Help-Tablet`

Your new help keeps its layout, its words and its scenes, as asked. Only the look is fitted to the rest: raised
buttons, the same switch for the two halves as on Challenges, the dialog’s colours, a round close button.

Purple stays the colour that explains: the ring, the arrow, the step you are on.

Every game uses it. The pictures show Hive (techniques), Crates and Bubbles, so each layout is there once.

### Help that opens by itself

Boards: `Help-New`, `Help-New-Desktop`

When a level brings something new. No list, no cross: Skip, or go through the cards. The last button starts the level,
as today.

### What’s new

Boards: `News`, `News-Side`, `News-Desktop`, `News-Tablet-Side`, `News-Tablet`, `News-2`

One card for each announcement, with Back and Next. The cross and Got it both close it. If only one is new, there is
only Got it.

The first card is the one for this redesign; its words are a draft. The blue line about Zen is only there for players
who have played Zen before.

An announcement can still have a choice and a button to its game (last picture).

With the phone on its side the text scrolls; picture and buttons stay.

### First start: sound

Boards: `Sound`, `Sound-Side`, `Sound-Desktop`, `Sound-Tablet-Side`, `Sound-Tablet`, `Sound-On`

Both start muted, with their sliders already at the usual volume: 50 % for effects, 25 % for music, in grey. So the
speaker button always does something: it turns that one on at that volume. Moving a slider turns it on too. Today the
sliders stand at 0, and the button seems dead.

One button: Done keeps whatever is set here. Without a touch that means both stay muted, at these volumes. What you
turn on is heard at once (last picture); nothing else in the dialog moves.

It comes once, before What’s new. The question about signing in is no longer in the row: it is a card on the home
page.

### A game in beta

Boards: `Beta`, `Beta-Side`, `Beta-Desktop`

Comes once for each game in beta, the first time you open it. As today, with an icon in the purple of the Beta ribbon.
A tablet shows the desktop’s size.

### Much is new here

Boards: `Much-New`, `Much-New-Side`, `Much-New-Desktop`

When you open a level far ahead, for example a daily challenge, that uses several things you have not met. As today;
To the campaign is the suggested way, Play anyway starts the level.

### Achievements and other pop-ups

Boards: `Pop`, `Pop-Play`, `Pop-Side`, `Pop-Desktop`, `Pop-Kinds`

Slides in from the top for five seconds, over everything, also over the win dialog. The line at the bottom shows the
time left; it waits while the mouse is on it.

A tap anywhere on it opens the achievement, so the Show link is gone. The cross closes it. Several come one after the
other.

In a level it lies below the top bar, so Back stays free. With the phone on its side it takes the left corner and
leaves the result readable.

The edge and the line have the colour of the medal. With reduced motion it fades in without sparks.

### Questions

Boards: `Ask-Zen`, `Ask-Account`, `Ask-Account-Side`, `Ask-Account-Desktop`, `Ask-Failed`

These replace the browser’s own message boxes. They all look like Delete in the Workshop: what happens, then two
buttons that say what they do. Only what can’t be undone is red.

No level could be made: until now a plain browser message. Now it says that another try can work, because levels are
made by chance. You can try again or go straight to the options. The same card in Endless and in the editors.

## Loading, errors, empty lists

### One card for all of it

Boards: `States`

Today these moments are a line of grey text, each written differently, and some show nothing at all or send the player
somewhere else without a word.

Now there is one card with Pim: what is the matter, what still works, and the one button that helps. If a saved list
can still be shown, a line above it says so instead.

Pim is shocked when something failed, looks around when there is nothing to show, and smiles when the player can start
something.

When building this: the card, the line and the loading shapes are shared components that every page and game uses. The
table lists each place with its words.

### Loading

Boards: `Load-Daily`, `Load-Daily-Desktop`, `Leaderboard-Loading`, `Load-Level`

A page that loads shows quiet shapes where its cards will be, so nothing jumps when they arrive.

In a level the frame is there at once, with the back button and More. Pim hops in the middle until the board is ready.

Both appear only if loading takes longer than a blink (about a third of a second), so a fast connection never
flickers.

With reduced motion the shapes don’t pulse and Pim doesn’t hop.

### No connection

Boards: `Off-Daily`, `Off-Daily-Desktop`, `Off-Daily-None`, `Leaderboard-Failed`, `Leaderboard-Failed-Desktop`,
`Off-Level`, `Off-Level-Side`, `Off-Level-Desktop`

With a saved list the levels stay playable: the line says the list is from the last visit. On the phone the other
players’ results are left out, on desktop a card says why they are missing.

With nothing saved, the card takes the place of the list.

A level that didn’t load: today the screen shows a technical message (“Could not load levels.json …”) and no button.
Now it has plain words and Try again. The back button and More stay, and the buttons that need a board are gone.

Bubbles and Hive use the same card.

### Not there, not ready

Boards: `Gone-Level`, `Wait-Daily`

A shared level that was taken back: today the player lands in the Workshop without a word. Now the card says what
happened and leads there.

Today’s level isn’t ready: the card stands where the level will be. The days before stay playable below it.

### Nothing there yet

Boards: `Empty-Mine`, `Empty-Mine-Desktop`, `Empty-Others`, `Empty-Filter`, `Empty-Endless`

An empty list says what will be here and how to begin.

The gold New level button moves into the card, so it isn’t there twice. With the first own level it goes back above
the list.

Endless has no button in its card: New level is right above it.

No level fits the filter: one button clears it.

### The card's words, place by place

| Where | Pim | Title | Text | Button |
|---|---|---|---|---|
| Challenges, nothing saved | shocked | No connection | The challenges will be here as soon as you’re back online. The Levels tab works without one. | Try again |
| Leaderboard | shocked | No connection | The leaderboard needs one. Your points are safe. | Try again |
| A level | shocked | This level didn’t load | There may be no connection right now. Try again in a moment. | Try again |
| A shared level that is gone | looks around | This level isn’t there any more | Its player may have taken it back. There are more in the Workshop. | Other levels |
| Today’s challenge | looks around | Today’s level is still being made | Look again in a few minutes. The days before are ready to play. | Look again |
| Challenges, Holidays | looks around | No holiday yet | The levels of the first holiday appear here when it starts. | none |
| Workshop, My levels | smiles | Build your first level | Place walls, boxes and Pim, and share the level when it’s ready. Or open a level you’ve solved and change it: More, Edit a copy. (Bubbles and Hive name their own pieces.) | New level |
| Workshop, Other players | looks around | Nobody has shared a level yet | Yours could be the first. | New level |
| Any list with a filter | looks around | No level fits | Try a wider filter, or another word. | Clear the filter |
| Endless | smiles | No levels yet | Choose how hard they may be and press New level. Every level stays here, so you can play it again. | none |
| Leaderboard, empty | smiles | Nobody is here yet | Solve a level and take the top step. | Play |
| Players of a level | smiles | Nobody is here yet | Be the first player with a username to solve it. | none |
| Achievements | smiles | Nothing earned yet | Solve a level to get your first one. | Play |
| Statistics | smiles | Nothing played yet | Your time counts while you play. | Play |

The line "No connection", with Try again:

| Where | Text |
|---|---|
| Challenges and shared levels, with a saved list | The list from your last visit. |
| Players of a level | Their results can’t be shown. |
| Statistics | Your numbers can’t be shown. |

## Holidays

### Play areas at Christmas

Boards: `Xmas-Crates`, `Xmas-Crates-Desktop`, `Xmas-Bubbles`, `Xmas-Bubbles-Side`, `Xmas-Hive`, `Xmas-Hive-Desktop`

While playing, the board itself is dressed up, and nothing else: every button stays where it is and the board keeps
its full size.

The boards are the ones the games already have: presents and snow in Crates, baubles and fairy lights in Bubbles, snow
and holly on the comb in Hive.

Behind the board a little snow falls, much less than on the other pages. It never falls over the board or the buttons.

Pim wears his hat, or the outfit the player chose.

With reduced motion the snow stands still. Decorations can be turned off in Settings, as today.

### Easter

Boards: `Hub-Easter`, `Hub-Easter-Desktop`, `Hub-Easter-Levels`, `Hub-Easter-Levels-Desktop`, `Easter-Crates-Desktop`

Grass and flowers grow on the edge of the first card, where the snow lies at Christmas, and along the bottom. The
bunny Pim is about.

The Easter levels have a green card.

The egg hunt (an egg hidden in every third level) goes: finding 240 eggs in two weeks is too tedious. When building
this, take it out of Crates: the card, the hidden eggs and the message for finding one.

The Easter levels stay hidden in a meadow: a solved one is painted and shows its stars, the next one glows.

While playing, only the board changes: eggs for boxes, tufts of grass, Pim with ears.

### Halloween

Boards: `Hub-Halloween`, `Hub-Halloween-Desktop`, `Hub-Halloween-Levels`, `Hub-Halloween-Levels-Desktop`,
`Halloween-Crates-Desktop`

A moon in the top right corner (behind the menu button on the phone), bats beside the cards, a cobweb with a spider in
the corner of the first card. Pim is a witch.

The Halloween levels are a pumpkin patch: solved ones light up, the next one glows.

With reduced motion the bats and the spider keep still.

The other holidays follow the same recipe: one thing on the edge of the first card, one behind the page, a card in the
holiday’s colour, Pim’s outfit, and today’s board decorations. Bubbles and Hive get the same pages with their own
pictures.

## Light look

### Play areas, light

Boards: `Light-Crates`, `Light-Crates-Desktop`, `Light-Bubbles`, `Light-Bubbles-Side`, `Light-Hive`,
`Light-Hive-Desktop`, `Light-Hive-Drawer`, `Light-Crates-Win`

The same layouts as in dark; only the colours change. They are today’s light colours: pale blue-grey page, white
buttons with a grey edge, orange as before.

The boards are light too, in the colours the games already have today: pale floor and blue-grey walls in Crates, the
same for the wall of Bubbles, lighter wax and cream number signs in Hive.

Text and small signs in orange, green, blue and red are darker here, so they can be read on white (at least 4.5 to 1
for text).

Hive paused: the covered comb is pale instead of dark brown.

### Home and a game’s page, light

Boards: `Light-Home`, `Light-Home-Desktop`, `Light-Hub`, `Light-Hub-Desktop`, `Light-Hub-Daily`,
`Light-Hub-Daily-Scrolled`, `Light-Hub-Daily-Desktop`, `Light-Bubbles-Hub-Daily-Desktop`,
`Light-Hive-Hub-Daily-Desktop`

Cards are white and stand on a grey edge. Solved levels are pale green, locked ones grey, your next level orange.

Every picture of a level shows the light board. The three pictures on the home page exist only in dark today; the
light ones are new and have to be made for the app as well.

The week has the colours of the light board: the room of Crates with pale floor and blue-grey walls, clear bubbles,
light wax. Crates stay wood.

The titles keep their colours, a little deeper.

### Settings, Achievements, Leaderboard, light

Boards: `Light-Settings`, `Light-Settings-Desktop`, `Light-Achievements`, `Light-Leaderboard`

Light, dark or like the device is chosen in Settings, General, as today.

### Dialogs, light

Boards: `Light-Help-Card`, `Light-Help-Desktop`, `Light-News`, `Light-Ask-Account`, `Light-Pop-Play`

White dialogs over a blue-grey veil. Purple still marks what Help explains, and only what can’t be undone is red.

All other dialogs follow the same colours.

### Editors, light

Boards: `Light-Editor-Crates`, `Light-Editor-Crates-Desktop`

The dots around the room show in grey. Room and tiles have the light floor, as in the level.
