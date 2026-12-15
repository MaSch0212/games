# Challenges tab: Daily and Holidays together (short design)

**Why:** in PR #3 the levels of past holidays sit at the bottom of the Daily tab, where players will hardly find them.
The navigation is to be overhauled later (a home screen with cards, option B); for now, the easiest fix (option C).

**Goal:** the hub has four tabs: Levels, Challenges, Endless, Workshop. Challenges has a switch at the top,
Daily | Holidays. Daily is the Daily tab as it is now, minus the past holidays. Holidays shows the holiday that is on
(its board) and below it the past holidays (the picker and board that are on the Daily tab now).

**Non-goals:** the home screen (B); a badge on the tab while a holiday is on; changes to the boards themselves.

**Approaches considered:** A, a fifth Holidays tab (five tabs do not fit with names on a phone; the tab is mostly empty
between holidays). B, a home screen of cards with a page per mode (best for finding things, but rebuilds the hub;
later). C, a Challenges tab with Daily and Holidays inside (picked: smallest change that gives past holidays a clear
place).

**Decided:**
- Tabs: Levels, Challenges, Endless, Workshop. Challenges takes the place of Daily.
- The switch is Daily | Holidays; Daily is the default.
- The holiday that is on is still on top of the Levels tab as well (that is where players see it first).

**My calls (correct me):**
- Tab name "Challenges" in English and German (Herausforderungen is too long for a tab); icon: a trophy.
- The address keeps saying which view is open: `#daily` and `#holidays` both open the tab, and the switch changes it
  (without a new history entry). Old links to `#daily` still work, and coming back from a level shows the view it was
  opened from.
- Holidays view: the holiday that is on first, then "Past holidays" with the existing picker (newest first) and its
  board. When there are none, one line says that holiday levels appear here from the first holiday on.
- The reminder of today's daily stays hidden on the Daily view only, so it shows on the Holidays view.
- The filters stay hidden on the whole Challenges tab, as on the Daily tab now.

**Left to the builder:** the look of the switch (in the style of the tabs), the short intro line of the Holidays view
(English and German), tests for the switch and the hashes, and updating the comments and README where they describe the
Daily tab. Covered by the unreleased holiday changeset (reword it if it mentions the Daily tab).
