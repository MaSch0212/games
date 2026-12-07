# Candidate Sokoban levels

New levels, not referenced by the app or by `tools/build-levels.mjs`. One JSON array per file, `batch-NN-x.json`.

Entry fields:
- `name`, `description` (short, written by the designer), `features` (e.g. ["ice","door"]), `size` ("9x7")
- `rows` (format: top of `web/src/sokoban/core/engine.js`)
- `difficulty` and `par` as reported by `node tools/lab.mjs check <file>`
- `rating` (0-10) and `ratingNote`: added afterwards by an independent reviewer
