-- The Optimal badge for results from before it was stored (1.0.0 started it empty): a level with the Flawless badge
-- whose fewest moves without a tip are at most its best possible number. Both may come from different wins, so this is
-- generous: undo was not needed for 3 stars, and the best result met the best possible.
UPDATE progress SET optimal = 1
WHERE optimal = 0 AND flawless = 1 AND best IS NOT NULL
  AND best <= (SELECT json_extract(l.data, '$.par') FROM levels l WHERE l.id = progress.level_id AND json_extract(l.data, '$.par') > 0);
