# Bubbles: ideas for new features

**Sound:** every new special bubble, power-up or goal needs its sound (docs/audio.md, "Every feature is heard").

Collected on 2026-12-17, reviewed by the owner on 2026-12-18. Ideas 1 to 5 (stones, blast bubbles, row breakers, wild
bubbles and pegs) are implemented, each with its own chapter. Idea 6 (side-wall portals) was built and taken out again.
Ideas 7, 8, 24 and 25 (chameleons, countdowns, clouds, turning line breakers) were implemented on 2026-12-18, with the
decisions noted under each; their chapters come after the challenge, so the levels before them kept their places.
The version-1 set was completed on 2026-12-18 (the owner: every clearly defined feature before the campaign grows):
ice and clear bubbles (10, 10b), keys and locks (12), paint (13), the fireflies goal (20) and power-ups (14 to 16 with
the charge meter, 19), each with a chapter of eight levels after the chameleons'.
Each idea now says whether it is **planned**, **parked** (not convinced yet, with the reason) or **dropped**.

## Direction: a casual game (decided 2026-12-18)

Sokoban is the hard game of this app; Bubbles is the casual one, more about fun than about challenge.

- **Winning is easy, three stars are moderate, Optimal is the challenge.** Every level keeps its difficulty rating, but
  shot limits are generous, so one or two stars come easily even on Master. Three stars take a good game. The Optimal
  badge stays on shots: no more shots than par, with three stars and without undo, as in Sokoban.
- **Points instead of bubbles left.** Popping scores, dropping scores more, a bigger single shot scores more, and every
  unused shot scores a lot. Players are pushed to use few shots, to drop rather than pop, and to do as much damage with
  one shot as they can. Each scoring bubble shows its points as it goes; a meter at the top shows the stars and how
  close the next one is. The star thresholds come from the points of the solver's solution.
- **Challenge lives in its own modes.** Rush is the challenge mode; later variants with their own leaderboards can
  follow.
- **Lenient shots.** The shot's hit box is smaller than a bubble, so a shot fits through a one-bubble gap.
- **Levels that look made by hand.** The generator gets many more shapes and patterns and leaves no stretch where the
  level solves itself.
- **Bubbles is in Beta**: breaking changes (new rules, all levels regenerated with new ids, saves reset) are fine.

Version 1 of the bubble shooter has plain coloured bubbles, a swap, a shot limit and levels taller than the screen.
This list is what could come after it. A feature is meant to arrive the way Sokoban's tiles did: one at a time, each
with its own chapter of levels that starts easy and uses nothing newer, and a tutorial card on the first level of the
chapter. Later chapters may mix it with what came before. A feature that cannot be explained on one card is too big.

The ideas are grouped by what they cost the level pipeline in `web/src/bubbles/core/`. The game state is the grid
(one colour per cell), the shots used, and the current and next bubble with the state of the seeded colour draw. The
solver, the classifier and the generator pay for everything added to it. Each idea has a rough cost: **S** (a day or
less, mostly engine and drawing), **M** (the solver or generator needs real work), **L** (changes how the search works).

## Rules for every feature

- **No ads, no energy, no shop.** This game exists because the ones in the app stores are full of them. Nothing is
  bought, nothing waits on a timer, nothing is handed out for coming back, and no level is tuned to be lost without a
  power-up.
- **Power-ups belong to the level.** A power-up is either a fixed number of charges the level starts with, a pickup
  inside a bubble on the board (pop or drop the bubble to get it, like Sokoban's magnets), or a meter filled by play in
  that level. Nothing carries over from one level to the next. So every player has the same means, the solver can use
  them, par includes them, and stars stay comparable.
- **Everything stays deterministic.** No real-time effect. Randomness is allowed only when the level's seed fixes it
  (the same shots give the same board, so undo stays exact and a daily level is the same for everyone), and only on
  purpose: a player should rarely depend on something they cannot see coming.
- **Hidden rows must stay fair.** The solver sees the whole level; the player sees the screen. A special bubble that
  acts over a distance could reach into rows the player has not seen. The rule proposed here: an effect only touches
  cells that are on screen when it happens, and the classifier's playouts only look at visible rows. Par may still
  profit from knowing the hidden rows, as it does in version 1.
- **The colour draw needs care.** It draws from the colours still on the board. A bubble that has no colour (stone) or
  cannot pop yet (ice) must not count, or the player gets colours with no use. A power-up shot is fired in place of the
  current bubble, costs one shot and does not advance the draw; the current bubble stays in the cannon.

A new feature touches: the engine (rules), the solver (actions and state), the classifier (playouts and the features
that feed the tier), the generator (placing it, and the feature list of a later endless mode), the strings (name,
tutorial card), the renderer, and a new chapter of levels.

## Only the engine and the renderer (static cells, no new state)

The cell just holds another kind of bubble. The solver's actions stay "land on a cell"; only the result of a landing
changes.

### 1. Stone bubbles (S)

- **How it plays:** a grey bubble that never pops and matches no colour. A shot that lands on it sticks as usual. The
  only way to remove it is to cut it off from the ceiling so that it falls.
- **Why:** it turns "pop what you can" into "find the bubbles this hangs from". It teaches dropping, which is the
  core skill of the game, better than any text can.
- **Touches:** engine (group search skips it), colour draw (ignore it), generator, renderer, tutorial.
- **Solver, generator, risk:** no solver change.
- **Decided 2026-12-18:** stones do not count for the win: a level is won when no coloured bubble is left. So stones may
  hang in the ceiling row, as fixed structure (arches, pillars) that stays.

### 2. Blast bubbles (S)

- **How it plays:** a dark bubble with an amber core. When a shot lands next to it, or a group next to it pops, it
  goes off and pops the six cells around it, whatever their colour. A blast that reaches another blast bubble sets
  that one off too.
- **Why:** the current colour stops mattering for one shot, so a bad draw can still be a good shot. Chains reward
  reading the board before shooting.
- **Touches:** engine (pop step becomes a small loop), renderer (flash, ring), generator, tutorial.
- **Solver, generator, risk:** no new state. The loop always ends because every blast bubble goes off once. The
  generator should place them where they are not the obvious first shot, or they only make levels easier; the
  classifier will show that as a higher success rate. Stones are not destroyed by a blast (keep stone simple).

### 3. Row breakers (S)

- **How it plays:** a bubble with a horizontal bar. When it pops as part of a group or is hit by a blast, every bubble
  in its row pops too. It has a colour and counts as a normal bubble until then.
- **Why:** a full row gone usually drops everything below it, so it is the big prize of a level. The decision is
  whether to spend shots on reaching it or to work around it.
- **Touches:** engine, renderer, generator, tutorial.
- **Solver, generator, risk:** no new state. Hidden rows: it can only be triggered when it is on screen, because it must
  be part of a visible group, so the fairness rule holds without extra work. The generator should put it above a wide
  mass, with no free group leading to it.

### 4. Wild bubbles on the board (S)

- **How it plays (decided 2026-12-18):** a bubble with a slow rainbow sheen that counts as every colour. It pops with a
  group of the shot's colour, and then every colour group of two or more that touches it pops with it: a combo. The
  first version (only the shot's group popped) felt flat. Other games differ (a wildcard for any colour, a third bubble
  for a pair, a bubble that copies its neighbour); the combo suits a casual game best.
- **Why:** one wild bubble set off at the right moment clears several colours at once.
- **Touches:** engine (group search with a joker), renderer, generator, tutorial.
- **Solver, generator, risk:** no new state. The group rule needs a clear definition: start the search from the shot's
  colour, let it pass into wild bubbles but not through them into other colours. Write that sentence on the tutorial
  card too.

### 5. Pegs (M)

Implemented; a good puzzle modifier for the campaign. They do not suit Zen and Rush (the board moves under them), so
they stay out of those modes.

- **How it plays:** a small fixed metal peg between the cannon and the bubbles, or a short piece of wall. Shots bounce
  off it like off a side wall. Bubbles never stick to it. It is on screen from the start and does not scroll with the
  level.
- **Why:** it takes away the straight shot and makes bank shots necessary. This is a puzzle about angles, not
  colours, so it adds variety without a new bubble kind.
- **Touches:** engine (shot tracing gets circle or segment obstacles), aim guide, renderer, generator, tutorial.
- **Solver, generator, risk:** the solver lists reachable landing cells by tracing shots, so it only needs the new
  tracer. Risks: a bounce off a round peg is sensitive to the angle, so the same aim must give the same path on every
  device (the exact ray tests of version 1 do that; keep it so), and a shot must not bounce for ever (cap the bounces,
  and a shot that comes back below the cannon is lost). Flat wall pieces are easier to aim around than round pegs;
  start with those.

### 6. Side-wall portals (M): tried and removed

- **Tried and removed (2026-12-18):** built with a chapter of its own, first with both ends at the same height (little
  more than a wrap-around), then at different heights. It still did not feel useful enough, and Zen and Rush, whose
  board moves, had no place for it. Do not bring it back without a new reason.

- **How it plays:** a marked stretch of the left wall and one of the right wall, at different heights (as built: the
  same height turned out to feel like a plain wrap-around). A shot that hits one comes out of the other, as far along
  it as it went in, with the same direction, instead of bouncing.
- **Why:** it gives every aim angle a second meaning and opens cells that no bounce can reach.
- **Touches:** engine (tracing), aim guide (must draw the jump), renderer, generator, tutorial.
- **Solver, generator, risk:** as for pegs, only the tracer changes. The portals are fixed on screen, not on level rows,
  so they do not scroll. Risk: with pegs in the same level, loops become possible; reject such levels as Sokoban
  rejects belt loops.

## Derived state (follows from the shot count)

These change over time, but the change follows from the number of shots fired, which is in the state already. The solver
carries nothing new; it only has to apply the step after each shot.

### 7. Chameleons (M): implemented

- **As built:** two colours, swapping after every shot (`CHAM` cell values: the colour now and the next). A change of
  colour never pops anything by itself; only a shot does. The bubble shows the next colour on its shoulder.

- **How it plays:** a bubble split into two or three coloured segments with a pointer. After every shot it switches to
  its next colour, in a fixed order that the bubble shows. It pops like a normal bubble of the colour it has now.
- **Why:** timing. A shot that is useless now is right one shot later, so the order of shots matters, and a swap can
  be used to wait.
- **Touches:** engine (step after each shot), colour draw (count its current colour), solver, classifier, generator,
  renderer, tutorial.
- **Solver, generator, risk:** the colour is `cycle[(start + shots) % length]`, so undo and replay stay exact. Risk: it
  can form a group of three by itself changing; decide that such a group pops at once (simplest, and fun to plan) and
  let the engine settle until nothing changes. Keep cycles at two colours in the first chapter.

### 8. Countdown bubbles (M): implemented

- **As built:** colourless (the owner's decision, like the blast bubble): only a shot landing next to it pops it (and
  blasts, bombs and lines reaching it), a group popping beside it does not. At zero it turns to stone and so does every
  bubble around it, specials included (the owner's decision, 2026-12-18; at first only the countdown itself did). It counts the shots made while it is on screen (its row at or below the view's top). Stones need not be cleared, so a stone left by a countdown never
  makes a level unwinnable, and the level is not lost early. The number is part of the cell value (`COUNT`).

- **How it plays:** a coloured bubble with a number. The number drops by one with every shot. If it reaches zero while
  the bubble is still there, the bubble and its six neighbours turn to stone. Popping or dropping it in time removes
  the threat.
- **Why:** it sets a priority. The player has to weigh the best shot now against the shot that reaches the countdown.
- **Touches:** engine, solver, classifier, generator, renderer, tutorial.
- **Solver, generator, risk:** derived from the shot count, so no new state beyond the stones it leaves (cell kinds are
  state already). Fairness: the count must only run while the bubble is on screen, otherwise a hidden one punishes the
  player unseen; that makes it "shots since it came into view", which is one small number per countdown in the state.
  Stone attached to the ceiling makes a level unwinnable, so a level is lost at once when that happens, and says why.

### 9. Sliding rows (L): parked

- **Parked 2026-12-18:** the generator leaves free space, and with it a moving row soon drops everything and the level
  solves itself.

- **How it plays:** a row marked with arrows moves one cell sideways after every shot and wraps around at the walls.
  What hangs below it stays where it is and is now held by other bubbles, or by none, and falls.
- **Why:** the board changes shape between shots, and a row can be used as a saw that drops whatever it lets go of.
- **Touches:** engine (shift, then drop check), solver, classifier, generator, renderer (the move must read clearly),
  tutorial.
- **Solver, generator, risk:** the offset follows from the shot count, but the generator can no longer think in fixed
  clumps, and greedy playouts get much worse at judging a level, so the classifier needs new tuning. Odd and even rows
  have 9 and 8 cells; a sliding row needs its own wrap rule. Listed for completeness; the last thing to build in this
  group.

## New cell state the solver must carry

### 10. Ice (M): implemented

- **As built:** `ICE + c`. A pop beside it, or a blast, bomb or line reaching it, melts it (it does not pop), and every
  block of ice it touches melts with it. The colour draw skips frozen colours while other colours are on the board.

- **How it plays:** a coloured bubble inside a block of ice. It joins no group and does not pop. A pop or a blast
  next to it melts the ice, and from then on it is a normal bubble. It falls like any other when cut off.
- **Why:** two steps where there was one. The player has to pop something beside the ice first, with a colour that
  may be awkward, and gets the frozen group as a reward.
- **Touches:** engine (one bit per cell), colour draw (frozen colours do not count until thawed, unless nothing else
  is left), solver, classifier, generator, renderer, tutorial.
- **Solver, generator, risk:** the bit is part of the cell, so the state key grows by nothing if a cell value already
  has spare room. Risk: a level whose last bubbles are all frozen with nothing to pop beside them is unwinnable; the
  generator checks with the solver as always, and the engine should detect it and say so.
- **Decided 2026-12-18:** ice bubbles that touch melt together: a pop next to one melts the whole cluster of ice.

### 10b. Clear bubbles (M): implemented

- **As built:** `CLEAR` (letter G), "glass bubbles" in the game. Any coloured bubble popping beside it gives it its
  colour (the first to pop); a blast or a line pops it like any bubble.

- **How it plays:** a colourless glass bubble. Like ice it joins no group; when a group pops next to it, it takes that
  group's colour and is a normal bubble from then on (the owner saw this in another game).
- **Why:** the player colours the board by choosing which group to pop next to it.
- **Touches:** as ice; the colour draw ignores clear bubbles.

### 11. Shell bubbles (M): parked

- **Parked 2026-12-18:** players would treat a shell like a stone and always drop it instead of popping it twice.

- **How it plays:** a bubble with a hard shell. The first pop it takes part in only cracks the shell; the bubbles
  around it pop, it stays. The second pop removes it. Dropping it removes it at once.
- **Why:** it makes dropping worth more than popping, and it leaves a single bubble behind that needs two new
  neighbours of its colour.
- **Touches:** engine, solver, classifier, generator, renderer (cracked look), tutorial.
- **Solver, generator, risk:** one bit per shell cell. Overlaps with ice: both are "not yet". Build only one of the two
  first and see whether the other still adds anything.

### 12. Keys and locks (M): implemented

- **As built:** `KEY + c` and `LOCK + c`. A lock never pops (blasts and lines pass it; a fireball burns it), never falls
  and holds what hangs from it. A key opens every lock of its colour on the board, not only those on screen, so a lock
  can never stay shut for good. A key cut off flies like a firefly; with nowhere to go it counts as collected. The
  generator puts the locks where clouds go (in a mass a cheap group cuts loose) and the key of their colour near the
  surface within nine rows.

- **How it plays (revised 2026-12-18):** a key sits inside a coloured bubble. Padlocked bubbles are pinned to the back
  wall: they never fall, and whatever hangs from them does not fall either. The key counts only when its bubble pops,
  so the player has to pick it up rather than let it fall. A key bubble that is cut off flies to the nearest bubble of
  its colour (as butterflies do, idea 20) instead of being lost. When the key is collected, every lock of its colour on
  screen opens and becomes a normal bubble, and whatever is then loose falls. Without the pinning a lock would be a
  stone, and the generator would have to make sure a lock can never be dropped.
- **Why:** players know keys already. It gives a level a first half and a second half, and a hidden reward: the drop
  when the locks open.
- **Touches:** engine (drop check treats locks as anchors), solver, classifier, generator, renderer, tutorial.
- **Solver, generator, risk:** one bit per key colour, or none if a lock is simply rewritten to a plain bubble when it
  opens. Hidden rows: a key only opens the locks on screen, so the generator must put key and locks within one screen
  of each other, or locks stay shut for good; the generator checks that, not the player.

### 13. Paint bubbles (M): implemented, as a paint bucket

- **As built (changed by the owner, 2026-12-18):** `PAINT`, one value of no colour, drawn as a rainbow bubble with a
  paint bucket. A shot that sticks beside it splashes the shot's colour from it, after the shot's own group has popped
  (the owner: paint only colours, it does not pop): the plain and clear bubbles still there up to `PAINT_R` = 2 steps
  away take that colour, a big group for the next shot. The bucket is used up. A blast, bomb or line pops it without a splash; a blast shot does not splash. The generator puts it 0 or 1
  deep among three colours or more, one or two to a level (more made levels too easy).
- **First version (replaced):** a bubble of a colour that painted its neighbours when it popped; it was hard to tell
  from a plain bubble and did little.

- **How it plays:** a bubble with a brush mark. When it pops, the bubbles around it take its colour before the drop
  check. If that makes a new group of three or more with the popped group gone, that group stays; it is for the next
  shot.
- **Why:** colour becomes something the player makes. One paint pop can turn a patchwork into one large group.
- **Touches:** engine, colour draw (colours can vanish from or return to the board), solver, classifier, generator,
  renderer, tutorial.
- **Solver, generator, risk:** colours are state already. The risk is the draw: a colour painted away may still be in
  the cannon or the next slot. Version 1 has this case already when a colour is popped away; use the same answer.

## Changes the shot or the queue (power-ups)

**As built (2026-12-18), the way power-ups are used:** a power meter beside the Swap button, in every level of the
power-ups chapter, Endless and the server's daily and holiday levels (`def.powers`). Dropped bubbles fill it (popped
ones do not: it pays for the habit the game wants), every 12 make a charge, up to three are held. A charge is spent on
any of three power-ups, picked when it is used: a **blast shot** (15), a **fireball** (14) or a **rainbow shot** (16).
Choosing which one, and when, is the decision; nothing is bought or carried to another level. A power-up is fired in
place of the bubble in the cannon: it costs a shot and the cannon keeps its bubbles. The aim shows what it would pop.
The solver does not use power-ups: par and the star lines are those of a game without them, so a power-up earned by
dropping makes three stars easier, which suits a casual game. Colour pick (17) is not built: the rainbow shot covers it.

Each of these adds an action to the solver: "use the charge now" beside "shoot" and "swap first". That multiplies
the branching, so the beam needs a rule such as "try a charge only on the best few landing cells".

### 14. Fireball (M): implemented (a power-up)

- **As built:** burns every bubble on screen whose centre its line passes within 0.8, stones, ice and locks too; blasts
  and bombs it burns go off.

- **How it plays:** the shot flies in a straight line, does not bounce, and destroys every bubble it touches until it
  leaves through the ceiling or a wall. What is cut off then falls.
- **Why:** it is a cut. The best use is rarely the longest line but the one that severs the most.
- **Touches:** engine (a second kind of trace), solver (new action, landing "cells" become angles), classifier,
  generator (how many charges, or where the pickup sits), renderer, HUD, tutorial.
- **Solver, generator, risk:** the action space is continuous in the angle. Reduce it to the angles at which the set of
  touched bubbles changes. Stones: the fireball should destroy them too, which makes it the one tool against a badly
  placed stone and gives the two features a reason to share a chapter later.

### 15. Blast shot (S, after blast bubbles): implemented (a power-up)

- **How it plays:** the shot sticks like a normal bubble and then goes off like a blast bubble.
- **Why:** a blast the player places. Easy to understand, good as the first held power-up.
- **Touches:** engine (reuses idea 2), solver (new action over the same landing cells), HUD, generator, tutorial.
- **Solver, generator, risk:** the cheapest power-up, since the landing cells are the ones the solver lists already.

### 16. Wild shot (S): implemented (a power-up, "rainbow shot")

- **As built:** it lands as a rainbow bubble that takes the colour of the biggest group it touches (ties: the lower
  colour), so it also takes the groups of two or more around it along.

- **How it plays:** the shot takes the colour of the largest group it touches where it lands and pops with it.
- **Why:** it saves a shot when the draw is wrong. That is also its weakness: it asks for no thought. Give it out
  rarely, as a pickup deep in a level, not as a starting charge.
- **Touches:** engine, solver, HUD, generator, tutorial.
- **Solver, generator, risk:** ties between groups need a fixed rule (largest, then lowest colour index) and the aim
  guide should show the colour it will take.

### 17. Colour pick (S)

- **How it plays:** once per level (or per charge) the player sets the current bubble to any colour on the board.
- **Why:** the same relief as the wild shot, but it asks a question: which colour, and when.
- **Touches:** solver (branching times the number of colours, once), HUD, tutorial. No engine rule changes.
- **Solver, generator, risk:** the changed bubble is not drawn again, so the draw stays as it was. Do not ship this and
  the wild shot both; pick one.

### 18. Longer preview and a hold slot (S / M)

Not a power-up (it is listed here because it changes the queue): the preview would show more bubbles in every level;
the hold slot could be for every level too, or a feature of some.

- **How it plays:** the queue shows the next three bubbles, not one. With a hold slot, the player may put the
  current bubble aside once and take it back later.
- **Why:** planning over several shots is the difference between a puzzle and a reflex game. The draw is deterministic
  already, so the preview costs nothing to compute.
- **Touches:** preview: HUD only. Hold slot: engine state (one slot), solver (one more action), classifier.
- **Solver, generator, risk:** caution with the preview: the draw depends on the colours left on the board, so a pop
  can change what was shown. Either show the preview as "likely" or fix the next three at the time they are shown;
  the second is clearer and is a small change to the draw.

### 19. Charge meter (M): implemented (see the head of this section)

- **How it plays:** dropped bubbles fill a meter; popped ones do not. When it is full, the player holds one charge of
  the level's power-up (fireball, blast shot or wild shot). The meter starts empty in every level.
- **Why:** it pays for the good habit, cutting groups loose, with the thing that helps most. It is the fair form of
  "earn a power-up": by play, inside the level, the same for everyone.
- **Touches:** engine (one counter in the state), solver, classifier, HUD, tutorial.
- **Solver, generator, risk:** one more number in the state, and it interacts with every drop, so par gets harder to
  find. Build it only after one power-up has had its own chapter with fixed charges.

An **aim guide** is not a power-up. A short guide is on for everyone. A full guide, through the first bounce to the
landing cell, belongs in the settings as a help, and a level solved with it can be recorded as such, the way Sokoban
records a result with or without a tip.

## Changes the win condition

A new goal changes what the solver searches for, what "par" means and what the generator builds, so each one is at
least M even when the rules are short.

### 20. Free the fireflies (M): implemented

- **As built:** `FLY + c`, `def.goal: 'fireflies'`. Four to nine fireflies a level (Easy to Master), in the upper 60 %
  of a level made 30 % bigger than its tier's (`SIZE_FOR` in `core/features.js`). Freeing the last one wins, and then everything left on the board
  falls and scores as dropped (the owner, 2026-12-18: the rest should not just stay). A firefly is free when its bubble pops; cut off, it flies to the
  nearest free spot beside a bubble of its colour (else beside any bubble; with nowhere to go it is free). The view
  rule: in a level of fireflies the view moves up while a firefly is above the screen, letting what is left below come
  down to two rows more. The HUD counts the fireflies still caught. A countdown running out never turns a firefly, key
  or lock to stone.

- **How it plays:** a few bubbles hold a firefly. The level is won when every firefly is free; the rest of the board
  may stay. The fireflies sit high up or in the hidden rows, and the HUD counts those still held.
- **Revised 2026-12-18 (from another game's butterflies):** a firefly must be popped free. A firefly bubble that is
  cut off flies to the nearest bubble of its colour, preferably a group, and sits there. A freed firefly could charge
  the current bubble with a spark; another game strikes a random bubble with it, which does not fit here. A fixed rule
  instead, for example "strikes the bubble whose loss drops the most".
- **Bats (noted 2026-12-18, from another game):** the same idea in a second look: a bat bubble must be popped, and a bat
  that is cut off flies to another group of its colour instead of falling. In that game the bat seems to pick a group
  at random. Here the pick must be fixed by the rule (the nearest group of its colour, ties broken by position) or by
  the level's seed, so undo, the solver and the daily level stay exact. Bats and fireflies could share one engine rule
  and differ only in look (bats for Halloween, fireflies for the rest), or bats could be a harder variant: they fly to
  the group farthest away, or higher up, so cutting one off costs more than popping it.
  In that game a special bubble can carry a bat too: a bomb or a row breaker with a bat must be set off where it hangs,
  and when it is cut off it flies away with the bat instead of falling. That makes the bat a marker on a cell rather
  than a colour of its own (one flag beside the cell value, or a cell value per special that can carry one), and the
  flight needs a target rule for bubbles without a colour: a bomb already flies to the nearest free cell where it can
  stick (idea 23); a breaker would fly to the nearest group of its colour like any bat.
- **Why:** the player no longer has to clear everything and must decide what to ignore. It also gives the amber glow
  of the art style a job.
- **Touches:** engine (win check), solver (goal test, and a new estimate of the shots still needed), classifier,
  generator, renderer, HUD, tutorial.
- **Solver, generator, risk:** the search gets shorter, which is good. Hidden rows: the player must know that more
  fireflies are above the screen, so show the count and an arrow at the top edge. The scroll rule of version 1 follows
  the lowest bubble; if the player leaves junk below, the view never scrolls. Either the view follows the lowest
  firefly once the fireflies on screen are gone, or the generator keeps every firefly reachable without leaving junk.
  That rule needs a prototype before the chapter is planned.

### 21. Marked bubbles (M): dropped

- **Dropped 2026-12-18:** the win check is the same as the fireflies', and its main use (unremovable structure as
  decoration) is covered by stones not counting for the win (idea 1).

- **How it plays:** some bubbles carry an amber ring. Clear all ringed bubbles to win. Stones in the ceiling row and
  other things that cannot be removed become legal decoration.
- **Why:** the same freedom as the fireflies, with a simpler picture and no creatures. It allows levels with fixed
  structure: stone arches, pillars, a locked core.
- **Touches:** as idea 20.
- **Solver, generator, risk:** as idea 20; it is the same change to the win check. Pick one of the two for the first
  goal chapter and build the other as its variant.

### 22. Drop count (S, after one other goal)

- **How it plays:** "Drop 30 bubbles". Only bubbles that fall count; popped ones do not.
- **Why:** it forbids the lazy solution. A level that is easy to clear can be hard to clear by drops alone.
- **Touches:** engine (counter, win check), solver (goal test), classifier, HUD, tutorial.
- **Solver, generator, risk:** a level can become unwinnable when too many bubbles were popped; the engine can tell
  (bubbles left < drops still needed) and should end the level then, with the reason.

### 23. Big bombs (S, planned)

- **How it plays:** a bomb bubble that pops everything within three cells when a shot lands next to it (or another
  blast reaches it; a group popping beside it does not). It sits on the board from the start, mostly near the bottom, so the player can set it off at once or keep it for
  later. A bomb that is cut off flies up to the nearest bubble instead of falling.
- **Why:** a big, satisfying moment and a choice of when to have it. (Another game hands such bombs out as a reward
  that nudges players to buy things; here it belongs to the level.)
- **Generator:** sparingly, a few levels with one bomb.

### 24. Clouds (S to M): implemented

- **As built:** a cloud with no bubble left beside it goes by itself (it holds nothing any more). Only a shot landing
  next to a cloud pops it (and blasts, bombs and lines reaching it); a group popping
  beside it does not. Clouds need not be cleared for the win, like stones. The generator puts a cloud in the mass a
  cheap group cuts loose, next to that group: once the group pops, the cloud holds the mass until it is shot.

- **How it plays (from another game, noted 2026-12-18):** a cloud holds bubbles in place, much like a lock (idea 12):
  it is pinned to the back wall, never falls, and what hangs from it does not fall either. Unlike a lock it needs no
  key: a shot that lands next to it, of any colour, pops the cloud, and whatever only hung from it falls.
- **Why:** cheap anchors that the player removes on purpose. A cloud above a big mass is a drop waiting for one shot,
  and the order matters: pop the cloud too early and the mass falls before its colours are used; too late and the shot
  was spent elsewhere.
- **Touches:** engine (anchors in the drop check, popping next to a shot), renderer, generator, tutorial.
- **Solver, generator, risk:** no new state (a cloud is a cell value). Decide whether a pop next to a cloud also pops
  it, or only a shot landing next to it (the note says a shot); and whether clouds must be cleared for the win (they
  are cleared with one shot each, so counting them is fair).



- **A ceiling that comes down:** that is Rush mode; done.
- **A cannon that moves:** dropped; it would make the solver, which already takes a while, much slower.
- **Anything in real time** (timers, bubbles that drift, shots that must be caught): breaks exact undo, the solver and
  the same daily level for everyone. Out of scope for now.
- **Randomness at play time:** allowed when the level's seed fixes it, so undo and comparisons stay exact, but used on
  purpose and sparingly. A hidden "mystery" bubble adds hidden information on top of the hidden rows; avoid that.


### 25. Turning line breakers (M): implemented

- **As built:** colourless, like a blast bubble (the owner's decision): a shot landing next to it sets it off, or an
  explosion reaching it. Letters H, R and L start it across, rising (/) or falling (\\). The line stops at the top of the
  view. A swap does not turn it.

- **How it plays (from another game, noted 2026-12-18):** a row breaker (idea 3) whose bar points along one of the
  three directions of the hex grid: across (as now), or along one of the two diagonals. It turns to the next direction
  after every shot, so its line changes from shot to shot. When it pops as part of a group or is hit by a blast, every
  bubble on its current line pops, from wall to wall. The level sets each breaker's starting direction; the bar always
  shows where the line runs now.
- **Why:** a diagonal line cuts through many rows at once, so it can cut a mass loose that no single row could. The
  turning adds timing: the player sets the breaker off when its line runs where it does the most, or spends a shot to
  wait for the right direction.
- **Touches:** engine (line cells for the two diagonals on the hex grid; the direction from the start direction and
  the shot count), level format (a letter per start direction), renderer (the bar at an angle, turning after each shot
  with a short animation, the laser along it), generator, tutorial.
- **Solver, generator, risk:** derived state, like chameleons (idea 7): the direction follows from the shot count, so
  the solver carries nothing new, but its duplicate check must tell states apart by the shot count modulo 3 while a
  turning breaker is on the board. A swap does not count as a shot, so it does not turn the bar. A diagonal reaches
  rows above the screen: the line should stop at the top of the view (nothing off screen should decide a shot).
  Introduce it after row breakers in the campaign.

## Next (decided 2026-12-18)

1. The casual direction: points, the star meter, generous shot limits, the smaller hit box.
2. Rainbow combo (idea 4), stones that do not count (idea 1), big bombs (idea 23).
3. A much richer generator, then every level generated anew.
4. Visuals and performance: more depth on the board, better stones, pops that run as a wave, no lag when many bubbles
   go and the view scrolls.

After that, from the planned ideas: ice and clear bubbles, chameleons, countdowns, keys and locks, paint, the
power-ups, the charge meter and the fireflies. "Later, around the game" stays for when this first feature set is clear.

## Later, around the game

The app already has these for Sokoban, and most of the plumbing is shared (see `README.md`).

- **Daily challenge:** Sokoban's is generated on the server from the date alone (`core/daily.js`, bundled for the
  server by `tools/build-daily.mjs`, stored once, results per day under the username). Bubbles can follow the same
  pattern once its generator is steady: a level per day, Hard or Expert, with a weekly theme drawn from the features
  that exist by then. The generator must give the same level for the same seed on every machine, so it must not depend
  on floating-point results that differ between engines; keep the seeded draw and the grid in integers.
- **Endless:** Sokoban generates levels in a web worker and keeps them in `localStorage`, with "Customize" for size,
  difficulty and required features. The bubble generator is much faster than Sokoban's, so this is mostly a list page
  and a feature list. A natural extra here: a long level of many screens as a relaxed mode.
- **Level editor and Workshop:** Sokoban's editor checks a level with the solver before it can be shared. A bubble
  level is a grid of cells, a colour count, a seed and a shot limit, so the editor is simple; the shot limit should come
  from the solver's par plus a slack the author picks, never typed in freely.
- **Achievements:** a new game registers a `Source` with `achievements.register` and ids `bubbles.<name>`, never
  changed once shipped. Ideas that fit: clear a level with shots to spare, drop 20 bubbles with one shot, solve a
  level without a swap, finish a chapter with three stars throughout.
- **Leaderboard:** the points come from stars and badges per level, counted on the server, as for Sokoban. The level's
  own score (pops, drops, combos, shots left; decided 2026-12-18) gives the stars; "Optimal" (par shots, three stars,
  no undo) carries over. Competitive scores belong to Rush and later challenge modes.
- **Stuck detection:** Sokoban tells the player when a level cannot be won any more. Here the same solver can say
  "not possible with the shots left", which matters more with stones, countdowns and drop goals.
