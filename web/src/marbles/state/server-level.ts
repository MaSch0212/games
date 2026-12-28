// An Marbles level as the server sends it (daily challenges and holiday levels, server/internal/daily/marbles.go): made by
// core/server.js, checked here before it is kept.
import { LABELS } from '../core/classify.js';
import type { Layout } from '../core/types';
import type { MarblesLevel } from '../levels';

const strings = (a: unknown): a is string[] => Array.isArray(a) && a.every((r) => typeof r === 'string');
/** Whether x has a level's layout (whether the board is a good one, core/board.js compile tells). */
export const isLayout = (x: unknown): x is Layout => {
  const l = x as Layout;
  return !!l && strings(l.rows) && strings(l.parts) && strings(l.covers) && strings(l.lanes) && Number.isInteger(l.room) && l.rows.length > 0;
};
/** The layout alone of whatever has one, as a copy. */
export const copyLayout = (l: Layout): Layout => ({ rows: [...l.rows], parts: [...l.parts], covers: [...l.covers], lanes: [...l.lanes], room: l.room });
/** What tells one layout from another. */
export const layoutKey = (l: Layout) => JSON.stringify([l.rows, l.parts, l.covers, l.lanes, l.room]);
export const isTier = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 5;

/** Whether x looks like a playable level. */
export function isMarblesLevel(x: unknown): x is MarblesLevel {
  const l = x as MarblesLevel;
  return isLayout(x) && typeof l.id === 'string' && Number.isInteger(l.par) && l.par >= 1 && isTier(l.tier) && strings(l.features);
}

/** The level with the label of its tier (the app's own words). */
export const labelled = <T extends MarblesLevel>(l: T): T => ({ ...l, label: LABELS[l.tier - 1] });
