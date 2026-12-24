// A game with holiday levels that exist only on /dev/ui (UiPage.tsx).
import type { HolidayId } from '../holiday';
import type { HubGame } from '../hub/game';
import { totalOf, type BoardLevel, type BoardSet, type HubHolidays } from '../hub/HolidayBoard';

export const EXAMPLE_DAY = '2026-12-23';
const set = (holiday: HolidayId, from: string, to: string): BoardSet => ({
  holiday, year: 2026, from, to,
  levels: Array.from({ length: totalOf(holiday) }, (_, i) => ({ id: `${holiday}-${i + 1}`, n: i + 1, day: holiday === 'christmas' ? `2026-12-${String(i + 1).padStart(2, '0')}` : from })),
});
const SETS = [
  set('christmas', '2026-12-01', '2026-12-26'), set('halloween', '2026-10-20', '2026-11-02'), set('easter', '2026-03-29', '2026-04-12'),
  set('aprilfools', '2026-04-01', '2026-04-01'), set('valentine', '2026-02-14', '2026-02-14'), set('carnival', '2026-02-05', '2026-02-18'), set('newyear', '2025-12-31', '2026-01-13'),
];
export const exampleSet = (h: HolidayId) => SETS.find((s) => s.holiday === h)!;

/** Halloween is all solved; of the others every fifth level is open. */
const done = (l: BoardLevel) => l.day < EXAMPLE_DAY && (l.id.startsWith('halloween') || l.n % 5 !== 4);
export const exampleGame = {
  id: 'example', title: 'Example', path: '/dev/ui', badges: { first: 'Flawless', second: 'Optimal', notFirst: '', whyFirst: '', notSecond: '', whySecond: '', goSecond: '' }, done,
  result: (l: BoardLevel) => (done(l) ? { stars: 1 + (l.n % 3), tip: l.n % 7 === 0, first: l.n % 3 === 2, second: l.n % 6 === 5 } : null),
  tier: (l: BoardLevel) => ({ tier: 2 + (l.n % 4), name: ['Medium', 'Hard', 'Expert', 'Master'][l.n % 4] }), picture: () => '',
} as unknown as HubGame;
export const exampleHolidays: HubHolidays = { sets: () => SETS, state: () => 'ok', refresh: () => {}, open: (l, today) => l.day <= today, href: () => '/dev/ui', text: (h) => `What the levels of ${h} are.` };
