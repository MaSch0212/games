-- Anonymous: nothing here identifies who voted.
CREATE TABLE ratings (
  id          INTEGER PRIMARY KEY,
  level_id    TEXT NOT NULL REFERENCES levels (id),
  layout_hash TEXT NOT NULL,
  rows        TEXT NOT NULL, -- the layout that was played; the level may have changed since
  stars       INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  app_version TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL
);
CREATE INDEX ratings_level ON ratings (level_id);
