-- The games a player put first and those they hid. The later edit counts as a whole, so nothing removed comes back.
CREATE TABLE my_games (
  user_id   INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  owner     TEXT NOT NULL,              -- random; tells a device whether its lists are this account's
  favorites TEXT NOT NULL DEFAULT '[]', -- JSON, in the order they were chosen
  hidden    TEXT NOT NULL DEFAULT '[]',
  edited_at INTEGER NOT NULL DEFAULT 0  -- ms
);
