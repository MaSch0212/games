# Notes for coding agents

Browser games as one SolidJS app (`web/`), built with Vite; `README.md` explains the layout.

Before you call a change done, run the checks it needs, not the whole `pnpm check` (it takes long): `pnpm typecheck`
for TypeScript, `pnpm exec vitest run <files or folder>` for the web tests near the change, `pnpm test:go` for the
server, `pnpm test:solver` / `pnpm test:levels` for the Crates core and levels (see below), `pnpm test:daily` for the
daily-challenge bundle, `pnpm test:release` for changesets. Run the full `pnpm check` only when asked or before a release.

A change that players or whoever runs the server will notice also gets a changeset, in the same commit:
`pnpm changeset add <major|minor|patch> <breaking|security|feat|improve|perf|fix> "<what changed, for them>"` (see
`.changeset/README.md`). The bump is `patch` unless the change is a `feat` (`minor`: something that could not be done
before) or `breaking` (`major`: ask the owner first); an improvement, however large, is a `patch`. Do not edit the version or
`CHANGELOG.md` by hand; the Release workflow does that.
Something big that every player should hear of (a new game, a new mode) also gets an announcement in What's new
(`NEWS` in `web/src/shared/news.ts`, see the README); ask the owner first, it is not for ordinary changes.

Dependencies must be at least 7 days old. For npm packages pnpm enforces it (`minimumReleaseAge` in
`pnpm-workspace.yaml`); if an install fails on it, pick an older version instead of excluding the package. Go has no
such setting: when adding or upgrading a module in `server/go.mod`, choose a version published at least 7 days ago
(`go list -m -json <module>@<version>` shows its `Time`).

Sound effects and music: read `docs/audio.md` before adding or changing a sound (one style for the whole app, every file
levelled alike; made in code or CC0 only). A new or changed music track: the skill `music-tracks` (`.claude/skills/music-tracks/SKILL.md`). To hear them all and see where each is used: `/dev/sounds` in development.

The look: read `docs/ui-style.md` before adding or changing anything players see. Use its variables and the shared parts
(`web/src/shared/ui/`, `web/src/shared/page/`); a new part goes into the guide and onto `/dev/ui` in the same commit. The approved
designs and the plan behind them: `docs/superpowers/specs/2026-12-23-ui-rework-design.md`.

**Every new feature is heard.** A new button gets the interface's tap by itself (`uiSoundFor` in
`web/src/shared/audio.ts`); give it `data-sfx` when it opens or closes something or is one of several choices (switches go `on` and `off` by
themselves), or when it plays its own sound (then `data-sfx="none"`). A new Crates tile or move event, a new Bubbles special or shot result, a new field of a Jewels step or a new Escape or Marbles extra needs its line in
the game's `game/sounds.ts` (`web/src/crates/`, `bubbles/`, `jewels/`, `escape/`, `marbles/`): the sound it makes, or why it makes none.
A test beside it fails until it has one. Prefer a sound the app already has (at another pitch or level) over a
new file; a new file follows `docs/audio.md`.

## Every game with levels

Crates, Bubbles, Hive, Jewels, Escape and Marbles share one frame: a campaign, a Challenges tab with daily and holiday levels made by the server,
progress synced with the account, results per daily challenge and a leaderboard that adds into the overall one.
**`docs/game-frame.md` describes it; a new game follows it, and a change to one game's part of it is made in the
others' too.**

**Crates, Bubbles and Hive are released**: their levels, ids and rules and the players' saves stay valid; ask the owner
before anything that breaks them. **Jewels, Escape and Marbles are in Beta** (not released): breaking changes are fine there, such
as new rules, every level generated anew (`--fresh`, new ids) or a save format that starts over.

## Crates (`web/src/crates/`)

The game had another name before, a trademark: do not bring it back, in text, code or data. It is kept only in the
redirects to the new name (see the top of `README.md`).

`core/` (rules, solver, classifier, generator) stays plain JavaScript: `tools/*.mjs` import it without a build.

- How the game, the level pipeline and the tools fit together: the Crates section of `README.md`.
- Hand-built levels, their file format and how to check them: `tools/levels/DESIGN.md`.
- **Ideas for new features (not implemented, nothing decided yet): `docs/crates-feature-ideas.md`.** Read it before
  proposing or adding a new tile type or mechanic.

After changing anything in `core/`, run `node tools/build-daily.mjs`: the server runs the daily-challenge generator
from that bundle (`server/internal/daily/gen.js`; `pnpm test:daily` checks it is current). A change to the generator
changes the levels of days not generated yet; update the level in `server/internal/daily/daily_test.go` then.

After changing the solver, the classifier or the levels, run:

```
node tools/similar.mjs <new levels>.json   # before adding levels: no repeat (rotated, mirrored, nearly the same)
node tools/assign-ids.mjs          # after adding levels: every level needs its permanent id
node tools/test/solver.test.mjs
node tools/build-levels.mjs --master 32   # keeps the shipped generated levels; never pass --fresh unasked
node tools/test/ids.test.mjs
node tools/verify.mjs
```

## Hive (`web/src/hive/`)

`core/` stays plain JavaScript (`tools/hive/*.mjs` imports it).
How it fits together: the Hive section of `README.md`. **Before changing the generator, the solver or the difficulty,
read `docs/hive-generator.md`** (how it works, what was measured) **and `docs/hive-difficulty.md`** (what the owner
wants, where the difficulty work stands, the play-test rounds and the open decisions; add new findings to it). After
changing `core/`, run `pnpm exec vitest run web/src/hive`, then
`node tools/hive/build-levels.mjs` when the levels should follow (never `--fresh` unasked) and
`node tools/build-daily.mjs` (`pnpm test:daily` checks `server/internal/daily/hive.js` is current).

## Jewels (`web/src/jewels/`)

Jewels is in Beta (see above). `core/` stays plain JavaScript (`tools/jewels/*.mjs` imports it).
How it fits together: the Jewels section of `README.md`; the rules and why they are so:
`docs/superpowers/specs/2026-12-25-jewels-design.md`. It is a game of its own in its genre: no other game's name,
jewel set, look or words, in text, code or data. After changing `core/`, run `pnpm exec vitest run web/src/jewels`
(it replays every level's solution), `node tools/jewels/build-levels.mjs` when the levels should follow (never `--fresh` unasked) and
`node tools/build-daily.mjs` (`pnpm test:daily` checks `server/internal/daily/jewels.js` is current). After changing the
generator or the solver, also run `node tools/jewels/measure.mjs`; what it should show is in the design's Levels part.

## Escape (`web/src/escape/`)

Escape is in Beta (see above). `core/` stays plain JavaScript (`tools/escape/*.mjs` imports it).
How it fits together: the Escape section of `README.md`; the rules and the ideas left out:
`docs/superpowers/specs/2026-12-25-escape-design.md`. After changing `core/`, run `pnpm exec vitest run web/src/escape`,
`node tools/escape/build-levels.mjs` when levels are missing (`--rerate` after a change to `classify.js`; never `--fresh`
unasked), `node tools/escape/build-seeds.mjs` when a rule or the score changed and `seeded.test.ts` fails and `node tools/build-daily.mjs` (`pnpm test:daily` checks `server/internal/daily/escape.js` is current).

## Marbles (`web/src/marbles/`)

Marbles is in Beta (see above). `core/` stays plain JavaScript (`tools/marbles/*.mjs` imports it).
How it fits together: the Marbles section of `README.md`; the rules and the ideas left out:
`docs/superpowers/specs/2026-12-28-marbles-design.md`. It is a game of its own in its genre: no other game's name, levels or
words, in text, code or data; no lives, boosters or coins. After changing `core/`, run `pnpm exec vitest run web/src/marbles`,
`node tools/marbles/build-levels.mjs` when levels are missing (`--rerate` after a change to `classify.js`; never `--fresh`
unasked) and `node tools/build-daily.mjs` (`pnpm test:daily` checks `server/internal/daily/marbles.js` is current).

## Bubbles (`web/src/bubbles/`)

`core/` stays plain JavaScript (`tools/bubbles/*.mjs` imports it). How it fits together: the Bubbles section of
`README.md`. **Ideas for new features: `docs/bubbles-feature-ideas.md`**; read it before adding a special bubble,
power-up or goal. **Before changing the level generator, the judge, the solver's objective or the star lines, read
`docs/bubbles-generator.md`**: what was measured, what went wrong before, and the checks to run before and after. After changing the engine, the solver or the generator, measure with `node tools/bubbles/measure.mjs` (see that doc), run `node tools/bubbles/build-levels.mjs`
(never `--fresh` unasked: it changes every level) and `pnpm exec vitest run web/src/bubbles`, which replays every
level's solution. The server makes Bubbles' daily and holiday levels from `core/` too: after changing it, run
`node tools/build-daily.mjs` (`pnpm test:daily` checks `server/internal/daily/bubbles.js` is current).
