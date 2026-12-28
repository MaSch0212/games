-- The feedback a signed-in player sent: which GitHub issue it became. The issue itself is on GitHub and stays there
-- when the account is deleted. What players send without an account is only kept in their browser.
CREATE TABLE feedback (
  repo       TEXT NOT NULL,    -- owner/name
  number     INTEGER NOT NULL, -- of the issue
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,    -- 'bug' or 'change'
  title      TEXT NOT NULL,    -- as the player wrote it
  url        TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (repo, number)
);
CREATE INDEX feedback_user ON feedback (user_id);
