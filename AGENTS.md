# Notes for coding agents

Browser games as one SolidJS app (`web/`), built with Vite; `README.md` explains the layout. Run `pnpm check` before
you call a change done.

A change that players or whoever runs the server will notice also gets a changeset, in the same commit:
`pnpm changeset add <major|minor|patch> "<what changed, for them>"` (see `.changeset/README.md`). Do not edit the
version or `CHANGELOG.md` by hand; the Release workflow does that.

## Sokoban (`web/src/sokoban/`)

`core/` (rules, solver, classifier, generator) stays plain JavaScript: `tools/*.mjs` import it without a build.

- How the game, the level pipeline and the tools fit together: the Sokoban section of `README.md`.
- Hand-built levels, their file format and how to check them: `tools/levels/DESIGN.md`.
- **Ideas for new features (not implemented, nothing decided yet): `docs/sokoban-feature-ideas.md`.** Read it before
  proposing or adding a new tile type or mechanic.

After changing the solver, the classifier or the levels, run:

```
node tools/assign-ids.mjs          # after adding levels: every level needs its permanent id
node tools/test/solver.test.mjs
node tools/build-levels.mjs --master 32   # keeps the shipped generated levels; never pass --fresh unasked
node tools/test/ids.test.mjs
node tools/verify.mjs
```
