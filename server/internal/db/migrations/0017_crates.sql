-- The first game is called Crates now. Its rows move from its former name: the players' own levels (user_levels.game,
-- whose default is rebuilt with the table, as SQLite cannot change a default in place) and the ids of its achievements
-- and counters ('<game>.<name>'). The former name stays only here and in the app's redirects.
CREATE TABLE user_levels_new (
  id           TEXT PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name         TEXT NOT NULL DEFAULT '',
  rows         TEXT NOT NULL,
  checked      TEXT NOT NULL DEFAULT '{}',
  updated_at   INTEGER NOT NULL,
  deleted      INTEGER NOT NULL DEFAULT 0,
  author       TEXT NOT NULL DEFAULT '',
  published_at TEXT,
  copied       INTEGER NOT NULL DEFAULT 0,
  game         TEXT NOT NULL DEFAULT 'crates',
  extra        TEXT NOT NULL DEFAULT '{}'
);
INSERT INTO user_levels_new (id, user_id, name, rows, checked, updated_at, deleted, author, published_at, copied, game, extra)
  SELECT id, user_id, name, rows, checked, updated_at, deleted, author, published_at, copied,
         CASE game WHEN 'sokoban' THEN 'crates' ELSE game END, extra
  FROM user_levels;
DROP TABLE user_levels;
ALTER TABLE user_levels_new RENAME TO user_levels;
CREATE INDEX user_levels_user ON user_levels (user_id);
CREATE INDEX user_levels_published ON user_levels (published_at) WHERE published_at IS NOT NULL;
CREATE INDEX user_levels_user_game ON user_levels (user_id, game);

UPDATE achievements SET achievement = 'crates.' || substr(achievement, 9) WHERE achievement LIKE 'sokoban.%';
UPDATE achievement_counters SET name = 'crates.' || substr(name, 9) WHERE name LIKE 'sokoban.%';
