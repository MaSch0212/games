// A Bubbles level as the server sends it (daily challenges and holiday levels, server/internal/daily/bubbles.go): made
// by core/server.js, checked here before it is kept.
import { LABELS } from '../core/tiers.js';
import type { BubbleLevel } from '../levels';

export const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Whether x looks like a playable level. */
export function isBubbleLevel(x: unknown): x is BubbleLevel {
  const l = x as BubbleLevel;
  return !!l && typeof l.id === 'string' && Array.isArray(l.rows) && l.rows.every((r) => typeof r === 'string') &&
    Number.isInteger(l.cols) && Number.isInteger(l.shots) && Number.isInteger(l.par) && l.par >= 1 &&
    Number.isInteger(l.tier) && l.tier >= 1 && l.tier <= 5 && Array.isArray(l.solution) && (l.stars == null || Array.isArray(l.stars));
}

/** The level with the label of its tier (the app's own words). */
export const labelled = <T extends BubbleLevel>(l: T): T => ({ ...l, label: LABELS[l.tier - 1] });
