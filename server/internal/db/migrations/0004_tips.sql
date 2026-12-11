-- Tips: a level solved only with a tip keeps that result apart (assisted), and the tips used per level count for good.
-- best becomes optional: a level can have only an assisted result, or only tips used.
CREATE TABLE progress_new (
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  level_id   TEXT NOT NULL REFERENCES levels (id),
  best       INTEGER,                    -- fewest moves without a tip
  flawless   INTEGER NOT NULL DEFAULT 0,
  assisted   INTEGER,                    -- fewest moves with a tip
  tips       INTEGER NOT NULL DEFAULT 0, -- tips used
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, level_id)
);
INSERT INTO progress_new (user_id, level_id, best, flawless, updated_at)
  SELECT user_id, level_id, best, flawless, updated_at FROM progress;
DROP TABLE progress;
ALTER TABLE progress_new RENAME TO progress;
