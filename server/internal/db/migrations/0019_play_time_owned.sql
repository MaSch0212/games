-- Time that was an account's once is never linked to another one, also after the account was deleted (which clears
-- user_id on the rows of all its devices).
ALTER TABLE play_time ADD COLUMN owned INTEGER NOT NULL DEFAULT 0;
UPDATE play_time SET owned = 1 WHERE user_id IS NOT NULL;
