CREATE TABLE levels (
  id          TEXT PRIMARY KEY,
  collection  TEXT NOT NULL,              -- 'campaign', 'lab' or 'endless'
  set_key     TEXT NOT NULL DEFAULT '',   -- lab round
  position    INTEGER NOT NULL DEFAULT 0, -- order within the collection
  rows        TEXT NOT NULL,              -- the layout, one row per line
  data        TEXT NOT NULL,              -- the level as JSON, as the app receives it
  layout_hash TEXT NOT NULL,
  active      INTEGER NOT NULL DEFAULT 1  -- removed levels are kept, so ratings keep their level
);
CREATE INDEX levels_active ON levels (collection, active, position);

CREATE TABLE meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
