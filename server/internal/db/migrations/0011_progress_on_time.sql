-- Daily challenges: a level solved on its own day (in the player's time zone) rather than later. Kept once earned.
ALTER TABLE progress ADD COLUMN on_time INTEGER NOT NULL DEFAULT 0;
