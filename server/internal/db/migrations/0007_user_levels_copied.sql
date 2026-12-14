-- A player's own level made from another level (a copy of a campaign, endless or shared level): the app never shows
-- its best solution. Once set it stays set.
ALTER TABLE user_levels ADD COLUMN copied INTEGER NOT NULL DEFAULT 0;
