// Daily challenges: which level each day gets. The server generates them (it runs this file in goja, see
// server/internal/daily) and the app only downloads them, but everything here is plain JavaScript without a clock: the
// same date always gives the same level, in any engine and on any machine.
//
// A week runs Monday to Sunday and has a theme: one special tile all its levels use (or "mixed", any tiles). Monday to
// Thursday are Hard, Friday to Sunday Expert, and Sunday is the big room: the largest room size, with 5 boxes.
import { FEATURES, generateLevel } from './endless-gen.js';
import { makeRng } from './generator.js';
import { dayNumber, mondayOf, weekday } from './dates.js';

export { addDays, dateOf, dayNumber, mondayOf, weekday } from './dates.js';

// exit is left out: the generator rarely finds Hard exit levels (exits still come up in mixed weeks)
export const THEMES = ['mixed', ...FEATURES.filter((f) => f !== 'exit')];

// FNV-1a: a seed from a text
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

// the themes of the weeks from 2024 on, worked out once as far as asked
const themes = [];
const RECENT = 14; // a theme is not played again within this many weeks

/**
 * The theme of the week date is in: drawn among the themes not played in the 14 weeks before, so every theme comes
 * back within a few months but never soon after it was played.
 */
export function weekTheme(date) {
  const week = Math.floor(dayNumber(mondayOf(date)) / 7);
  if (week < 0) throw new Error('daily challenges start in 2024: ' + date);
  const rng = makeRng(hash('daily-themes'));
  while (themes.length <= week) themes.push(null);
  for (let w = 0; w <= week; w++) {
    const r = rng(); // one draw per week, in order, so a week's theme never depends on how far was asked before
    if (themes[w]) continue;
    const recent = themes.slice(Math.max(0, w - RECENT), w);
    const free = THEMES.filter((x) => !recent.includes(x));
    themes[w] = free[Math.floor(r * free.length)];
  }
  return themes[week];
}

/** What the level of a date has to be: { date, theme, difficulty, size, boxes (undefined: the size's number), seed }. */
export function dailyPlan(date) {
  if (dayNumber(date) == null) throw new Error('not a date: ' + date);
  const day = weekday(date);
  const theme = weekTheme(date);
  return {
    date,
    theme,
    difficulty: day < 4 ? 'hard' : 'expert',
    size: day === 6 ? 'xlarge' : 'medium',
    boxes: day === 6 ? 5 : undefined,
    seed: hash('daily-' + date),
  };
}

/**
 * Generates the level of a date: { date, theme, rows, par, score, tier, label, mech }. Without a time limit (a fixed
 * number of rooms per attempt instead), so the result does not depend on how fast the machine is. When no attempt hits
 * the difficulty exactly, the closest level found is taken; when the theme gives no level at all, any tiles are allowed.
 * quick: a medium room with the size's boxes and fewer rooms per attempt, for when the full search took too long (see
 * server/internal/daily).
 */
export function generateDaily(date, { quick = false } = {}) {
  const plan = dailyPlan(date);
  const target = plan.difficulty === 'hard' ? 3 : 4;
  const size = quick ? 'medium' : plan.size;
  const boxes = quick ? undefined : plan.boxes;
  const maxTries = quick ? 20 : 60;
  let best = null;
  for (const feats of plan.theme === 'mixed' ? [[]] : [[plan.theme], []]) {
    for (let a = 0; a < 6 && !best?.exact; a++) {
      const r = generateLevel({ size, boxes, difficulty: plan.difficulty, feats }, { seed: (plan.seed + a * 0x9e3779b9) >>> 0, maxTries, budgetMs: 1e12 });
      if (r && (!best || Math.abs(r.tier - target) < Math.abs(best.tier - target))) best = r;
    }
    if (best) break;
  }
  if (!best) return null;
  return { date, theme: plan.theme, rows: best.rows, par: best.par, score: best.score, tier: best.tier, label: best.label, mech: best.used };
}
