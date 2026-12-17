-- Scores of the score-based modes (Bubbles Zen and Rush), per player, game, mode and day (the player's local date,
-- 'YYYY-MM-DD'), so boards of a week or a month can come later. The app sends a day's value again and again; the
-- larger one is kept. How a mode's days add up for its board (summed or the best) is the server's table of modes.
-- updated_at: when the value last grew (RFC 3339), for ties on the board.
CREATE TABLE scores (
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  game       TEXT NOT NULL,
  mode       TEXT NOT NULL,
  day        TEXT NOT NULL,
  value      INTEGER NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, game, mode, day)
);
CREATE INDEX scores_board ON scores (game, mode, day);
