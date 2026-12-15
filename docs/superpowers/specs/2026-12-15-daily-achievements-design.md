# Achievements for the daily challenges

Agreed on 2026-12-15, for PR #2 (daily challenges, stacked on the achievements of PR #1).

## Intent

The daily challenges get their own achievements. They reward mostly the habit of playing every day (solving a
challenge on its own day, streaks, whole weeks on time), and also catching up on earlier days, which stay playable.

## The achievements

A new section of the Sokoban achievements, "Daily challenges" (`group: 'daily'`), after Endless. All visible from the
start; their medals count for Achievement Hunter like every other.

| id | Name | Counts | Goals |
|---|---|---|---|
| `sokoban.punctual` | Punctual | dailies solved on their own day | 7 / 30 / 100 |
| `sokoban.daily-habit` | Daily Habit | the longest run of days in a row solved on their day | 3 / 7 / 30 |
| `sokoban.perfect-week` | Perfect Week | weeks (Monday to Sunday) with all seven days solved on their day | 1 / 4 / 12 |
| `sokoban.regular` | Regular | dailies solved, any day | 10 / 50 / 150 |
| `sokoban.week-complete` | Week Complete | weeks with all seven days solved, any day | 1 / 5 / 15 |
| `sokoban.sunday-best` | Sunday Best | Sunday challenges (the big room) solved, any day | 1 / 5 / 20 |

## Decisions

- A solve with a tip counts, as it already does for "on time".
- Everything comes from the saved results (`best`, `assisted`, `onTime`), which sync over the account: a daily's id is
  `daily-YYYY-MM-DD`, so its date, weekday and week follow from the id. The list of daily levels is not needed, so the
  values do not wait for it, and solves from other devices count at once.
- The longest run is worked out from all on-time dates, not kept as a counter: it is never lost, on any device.
- No server change: achievements are counted in the app.
- English and German texts; tests in `web/src/sokoban/achievements.test.ts`.

## Approaches

Only one fits: values in the Sokoban source, like the other achievements. A server-side count would split
achievements between app and server; a separate achievement source for the dailies would duplicate the Sokoban one's
data for no gain.
