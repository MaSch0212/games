-- Players build levels for more than one game: a row belongs to Sokoban or to Bubbles, and the one game never sees the
-- other's rows. extra holds what a game keeps beyond the rows and the check (JSON; Bubbles: seed and powers).
ALTER TABLE user_levels ADD COLUMN game TEXT NOT NULL DEFAULT 'sokoban';
ALTER TABLE user_levels ADD COLUMN extra TEXT NOT NULL DEFAULT '{}';
CREATE INDEX user_levels_user_game ON user_levels (user_id, game);
