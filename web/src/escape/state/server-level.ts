// An Escape level as the server sends it (daily challenges and holiday levels, server/internal/daily/escape.go): made by
// core/server.js, checked here before it is kept.
import { LABELS } from '../core/classify.js';
import type { Layout } from '../core/types';
import type { EscapeLevel } from '../levels';

export const DATE = /^\d{4}-\d{2}-\d{2}$/;

const strings = (a: unknown): a is string[] => Array.isArray(a) && a.every((r) => typeof r === 'string');
/** Whether x has a level's layout (whether the board is a good one, core/board.js compile tells). */
export const isLayout = (x: unknown): x is Layout => {
  const l = x as Layout;
  return !!l && strings(l.rows) && strings(l.blocks) && strings(l.kinds) && strings(l.exits) && l.rows.length > 0 && l.blocks.length === l.rows.length;
};
export const isTier = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 5;

/** Whether x looks like a playable level. */
export function isEscapeLevel(x: unknown): x is EscapeLevel {
  const l = x as EscapeLevel;
  return isLayout(x) && typeof l.id === 'string' && Number.isInteger(l.par) && l.par >= 1 && isTier(l.tier) && strings(l.features);
}

/** The level with the label of its tier (the app's own words). */
export const labelled = <T extends EscapeLevel>(l: T): T => ({ ...l, label: LABELS[l.tier - 1] });
