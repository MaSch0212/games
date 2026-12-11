-- Players who signed in, to sync their progress across devices. Ratings stay anonymous: nothing links them to a user.
CREATE TABLE users (
  id         INTEGER PRIMARY KEY,
  created_at TEXT NOT NULL
);

-- The sign-in accounts (Google, Microsoft, Apple, GitHub) of a user; a user can link several.
CREATE TABLE identities (
  provider   TEXT NOT NULL,
  subject    TEXT NOT NULL,             -- the provider's stable id for the account
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name       TEXT NOT NULL DEFAULT '',  -- shown in the settings, so the player knows which account it is
  email      TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE INDEX identities_user ON identities (user_id);

-- Only a hash of the cookie's token is kept.
CREATE TABLE sessions (
  token_hash BLOB PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

-- A sign-in on its way through the provider, for a few minutes. browser_hash ties it to the browser that started it.
CREATE TABLE auth_flows (
  state        TEXT PRIMARY KEY,
  browser_hash BLOB NOT NULL,
  provider     TEXT NOT NULL,
  nonce        TEXT NOT NULL,
  verifier     TEXT NOT NULL,
  return_to    TEXT NOT NULL,
  link_user    INTEGER REFERENCES users (id) ON DELETE CASCADE, -- set when a signed-in player links another account
  expires_at   TEXT NOT NULL
);

-- Best result per campaign or lab level. Endless levels stay on their device.
CREATE TABLE progress (
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  level_id   TEXT NOT NULL REFERENCES levels (id),
  best       INTEGER NOT NULL, -- fewest moves
  flawless   INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, level_id)
);

-- Tutorials already shown.
CREATE TABLE seen (
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  feature TEXT NOT NULL,
  PRIMARY KEY (user_id, feature)
);
