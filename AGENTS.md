# Notes for coding agents

Plain HTML, CSS and JavaScript browser games. No build step, no dependencies; `README.md` explains the layout and how
to serve the folder.

## Sokoban (`games/sokoban/`)

- How the game, the level pipeline and the tools fit together: the Sokoban section of `README.md`.
- Hand-built levels, their file format and how to check them: `tools/levels/DESIGN.md`.
- **Ideas for new features (not implemented, nothing decided yet): `docs/sokoban-feature-ideas.md`.** Read it before
  proposing or adding a new tile type or mechanic.

After changing the solver, the classifier or the levels, run:

```
node tools/test/solver.test.mjs
node tools/build-levels.mjs --master 32
node tools/verify.mjs
```
