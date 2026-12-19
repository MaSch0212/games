-- Games with a timer (Hive): the fastest win of a level without a tip, in seconds. Daily results rank by it after the
-- result itself.
ALTER TABLE progress ADD COLUMN seconds INTEGER;
