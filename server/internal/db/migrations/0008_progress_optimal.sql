-- The Optimal badge: a win without a tip and without undo in the best possible number of moves. Kept once earned,
-- like flawless.
ALTER TABLE progress ADD COLUMN optimal INTEGER NOT NULL DEFAULT 0;
