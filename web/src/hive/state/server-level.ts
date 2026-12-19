// A Hive level as the server sends it (daily challenges and holiday levels, server/internal/daily/hive.go): made by
// core/server.js, checked here before it is kept.
import { TIERS } from '../core/classify.js';
import type { HiveLevel } from '../levels';

export const DATE = /^\d{4}-\d{2}-\d{2}$/;
const strings = (a: unknown) => Array.isArray(a) && a.every((r) => typeof r === 'string');

/** Whether x looks like a playable level. */
export function isHiveLevel(x: unknown): x is HiveLevel {
  const l = x as HiveLevel;
  return !!l && typeof l.id === 'string' && Number.isInteger(l.w) && Number.isInteger(l.h) && strings(l.rows) && strings(l.marks) &&
    (l.patches === undefined || (strings(l.patches) && l.patches.length === l.h)) && Array.isArray(l.lines) && Number.isInteger(l.tier) && l.tier >= 1 && l.tier <= 5 && Array.isArray(l.stars) && l.stars.length === 2 &&
    typeof l.par === 'number' && l.par > 0;
}

/** The level with the label of its tier (the app's own words). */
export const labelled = <T extends HiveLevel>(l: T): T => ({ ...l, label: TIERS[l.tier - 1] });
