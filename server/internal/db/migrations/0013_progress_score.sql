-- Games scored by points (Bubbles): the highest score of a level, the more the better. Such a row leaves best and
-- assisted (moves) empty; which game a row belongs to follows from its level's collection (internal/games).
ALTER TABLE progress ADD COLUMN score INTEGER;
