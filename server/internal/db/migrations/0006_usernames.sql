-- The name a player shows in the leaderboard. Never taken from the sign-in account: a player without one does not
-- appear there. username_key is the name folded for comparing, so no two players share a name in another case.
-- username_skipped: the player said they want none, so the app does not ask again.
ALTER TABLE users ADD COLUMN username TEXT;
ALTER TABLE users ADD COLUMN username_key TEXT;
ALTER TABLE users ADD COLUMN username_skipped INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX users_username ON users (username_key) WHERE username_key IS NOT NULL;
