-- Achievements: the app decides when one is earned (it trusts its own rules, like the progress); the server keeps what
-- was earned and counts how many players hold each tier.
-- achievement is '<game>.<name>' (e.g. 'sokoban.flawless'; 'global.<name>' for the ones over all games). tier: 1 bronze,
-- 2 silver, 3 gold; a tier is never taken away again. earned_at: the app's clock in milliseconds.
CREATE TABLE achievements (
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  achievement TEXT NOT NULL,
  tier        INTEGER NOT NULL,
  earned_at   INTEGER NOT NULL,
  PRIMARY KEY (user_id, achievement, tier)
);
CREATE INDEX achievements_tier ON achievements (achievement, tier);

-- What the app counts for achievements (undos, teleports, wins in a row, ...), per device: a device only ever raises
-- its own values, so merging keeps the larger one, and the app adds the devices up (or takes the largest, by counter).
CREATE TABLE achievement_counters (
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  device  TEXT NOT NULL, -- chosen by the app (a UUID)
  name    TEXT NOT NULL,
  value   INTEGER NOT NULL,
  PRIMARY KEY (user_id, device, name)
);
