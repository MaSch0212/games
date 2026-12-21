-- Admins may see the statistics page (/admin/stats) and call its endpoints. Set by the owner of the server, e.g. with
-- `games-server -admin <username>`; nothing in the app can set it.
ALTER TABLE users ADD COLUMN admin INTEGER NOT NULL DEFAULT 0;

-- Time played, per device, game and day (the device's local date, 'YYYY-MM-DD'), for the statistics: how long and how
-- often the games are played and how many players come back. device is a random id the app chose (a UUID); nothing
-- else about the device is kept. game is a game's id or 'other' (the home page, leaderboard, settings, ...). The app
-- sends a day's total again and again; the larger one is kept. user_id: the account it was played with, while signed
-- in; when the account is deleted, the time stays without it.
CREATE TABLE play_time (
  device     TEXT NOT NULL,
  game       TEXT NOT NULL,
  day        TEXT NOT NULL,
  seconds    INTEGER NOT NULL,
  user_id    INTEGER REFERENCES users (id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (device, game, day)
);
CREATE INDEX play_time_day ON play_time (day);
CREATE INDEX play_time_user ON play_time (user_id) WHERE user_id IS NOT NULL;
