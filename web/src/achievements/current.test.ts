// The server counts achievements and medals per player (Top collectors) and knows them from a list of its own.
import { expect, test } from 'vitest';
import current from '../../../server/internal/achievements/current.json';
import { DEFS as bubbles } from '../bubbles/achievements';
import { DEFS as crates } from '../crates/achievements';
import { DEFS as escape } from '../escape/achievements';
import { DEFS as marbles } from '../marbles/achievements';
import { DEFS as hive } from '../hive/achievements';
import { DEFS as jewels } from '../jewels/achievements';
import { GLOBAL_DEFS } from './global';

test("the server's list has every achievement with its medals: server/internal/achievements/current.json", () => {
  expect(current).toEqual(Object.fromEntries([...crates, ...bubbles, ...hive, ...jewels, ...escape, ...marbles, ...GLOBAL_DEFS].map((d) => [d.id, d.tiers.map((x) => x.medal)])));
});
