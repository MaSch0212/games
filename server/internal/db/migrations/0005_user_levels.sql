-- Levels players built in the editor. A draft is private to its author; a published level is shared with everyone and
-- never changes again (it is also put into levels, collection 'community', so progress and ratings work as for others).
CREATE TABLE user_levels (
  id           TEXT PRIMARY KEY,                  -- chosen by the app (a UUID)
  user_id      INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name         TEXT NOT NULL DEFAULT '',
  rows         TEXT NOT NULL,                     -- the layout, one row per line
  checked      TEXT NOT NULL DEFAULT '{}',        -- what the app's solver found (JSON): status, par, score, tier, label, mech
  updated_at   INTEGER NOT NULL,                  -- the app's clock in milliseconds: the newer edit wins
  deleted      INTEGER NOT NULL DEFAULT 0,        -- kept, so other devices learn of the deletion
  author       TEXT NOT NULL DEFAULT '',          -- the name the author chose to show with a published level
  published_at TEXT                               -- set once, when published
);
CREATE INDEX user_levels_user ON user_levels (user_id);
CREATE INDEX user_levels_published ON user_levels (published_at) WHERE published_at IS NOT NULL;
